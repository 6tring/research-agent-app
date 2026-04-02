// Research service — orchestrates the full Producer → Auditor → Repairer pipeline.
// Manages the self-healing loop (up to MAX_ATTEMPTS) and emits SSE events
// for real-time dashboard updates.
import { PipelineError } from '../errors/index.js';
import { createReport, reportFromData } from '../entities/Report.js';

const MAX_ATTEMPTS = 3;

function createResearchService(
  producerService,
  auditorService,
  repairerService,
  wikipediaRepository,
  arxivRepository,
  reportRepository,
) {
  // Fetches evidence from both Wikipedia and arXiv in parallel.
  async function fetchEvidence(topic) { // file-scoped fetchEvidence()
    const [wikipedia, arxiv] = await Promise.all([
      wikipediaRepository.fetchEvidence(topic).catch(() => []), // wikipediaRepository scoped fetchEvidence
      arxivRepository.fetchEvidence(topic).catch(() => []), // arxivRepository scoped fetchEvidence
    ]);
    return { wikipedia, arxiv };
  }

  // Runs the full research pipeline with self-healing loop.
  // The emit callback sends SSE events to the connected client.
  // emit() is defined @researchController.js:21
  async function runPipeline(topic, emit = () => {}) { // emit accepts default empty callback 
    const session = await reportRepository.create(topic); // creates MongoDB session
    const sessionId = session._id.toString();
    emit({ type: 'session_created', data: { sessionId } });
    // Step 1: Fetch evidence.
    emit({ type: 'fetching_evidence', data: { topic } });
    console.log(`[Pipeline] Fetching evidence for "${topic}"`);
    const evidence = await fetchEvidence(topic); // parallel fetch calls
    await reportRepository.updateEvidence(sessionId, evidence); // stores fetched evidence
    const sourceCount = evidence.wikipedia.length + evidence.arxiv.length;
    console.log(`[Pipeline] Evidence fetched: ${evidence.wikipedia.length} Wikipedia, ${evidence.arxiv.length} arXiv (${sourceCount} total)`);
    if (sourceCount === 0) { // if no search results return null i.e. no results
      await reportRepository.fail(sessionId);
      throw new PipelineError(`No evidence found for topic "${topic}"`);
    }
    emit({
      type: 'evidence_fetched',
      data: {
        wikipediaCount: evidence.wikipedia.length,
        arxivCount: evidence.arxiv.length,
      },
    });
    // Step 2: Producer → Auditor → Repairer loop.
    let currentReport = null;
    let lastAuditResult = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      emit({ type: 'attempt_start', data: { attempt, maxAttempts: MAX_ATTEMPTS } });
      // Produce or repair. Re-produce if there is no report to repair
      // (e.g., the previous attempt failed during generation).
      if (!currentReport || !lastAuditResult) {
        emit({ type: 'producing', data: { attempt } });
        console.log(`[Pipeline] Attempt ${attempt}: Producing report via LLM`);
        try {
          currentReport = await producerService.produce(topic, evidence);
          console.log(`[Pipeline] Attempt ${attempt}: Report produced successfully`);
        } catch (err) {
          console.error(`[Pipeline] Attempt ${attempt}: Production failed — ${err.message}`);
          emit({ type: 'produce_error', data: { attempt, error: err.message } });
          await reportRepository.addAttempt(sessionId, {
            attemptNumber: attempt,
            report: null,
            auditResult: { valid: false, errors: [{ phase: 'produce', message: err.message }] },
            repairActions: [],
          });
          continue;
        }
      } else {
        console.log(`[Pipeline] Attempt ${attempt}: Repairing ${lastAuditResult.errors.length} error(s)`);
        emit({ type: 'repairing', data: { attempt, errorCount: lastAuditResult.errors.length } });
        const repairResult = await repairerService.repair(currentReport, lastAuditResult, evidence);
        currentReport = repairResult.report;
        console.log(`[Pipeline] Attempt ${attempt}: Repair actions — ${repairResult.actions.map(a => a.description).join('; ')}`);
        emit({ type: 'repair_complete', data: { attempt, actions: repairResult.actions } });
      }
      // Audit the current report.
      emit({ type: 'auditing', data: { attempt } });
      console.log(`[Pipeline] Attempt ${attempt}: Auditing report`);
      lastAuditResult = auditorService.audit(currentReport, evidence);
      console.log(`[Pipeline] Attempt ${attempt}: Audit result — schema:${lastAuditResult.schemaValid ? 'PASS' : 'FAIL'} grounding:${lastAuditResult.groundingValid ? 'PASS' : 'FAIL'} consistency:${lastAuditResult.consistencyValid ? 'PASS' : 'FAIL'} (${lastAuditResult.errors.length} errors)`);
      if (lastAuditResult.errors.length > 0) {
        lastAuditResult.errors.forEach(e => console.log(`[Pipeline]   ${e.phase}: ${e.path} — ${e.message}`));
      }
      // Record the attempt.
      await reportRepository.addAttempt(sessionId, {
        attemptNumber: attempt,
        report: currentReport,
        auditResult: lastAuditResult,
        repairActions: attempt > 1 ? [] : [],
      });
      emit({
        type: 'audit_complete',
        data: {
          attempt,
          valid: lastAuditResult.valid,
          schemaValid: lastAuditResult.schemaValid,
          groundingValid: lastAuditResult.groundingValid,
          consistencyValid: lastAuditResult.consistencyValid,
          errorCount: lastAuditResult.errors.length,
          errors: lastAuditResult.errors,
        },
      });
      // If the report passes all audits, the pipeline is complete.
      if (lastAuditResult.valid) {
        console.log(`[Pipeline] Attempt ${attempt}: All validations passed — pipeline complete`);
        const finalReport = createReport(currentReport); // wrap report with createReport entity factory
        await reportRepository.complete(sessionId, finalReport);
        emit({ type: 'pipeline_complete', data: { attempt, sessionId, report: finalReport } });
        return { sessionId, report: finalReport, attempts: attempt, status: 'completed' };
      }
    }
    // If all attempts fail — save the best report and mark as failed.
    console.error(`[Pipeline] All ${MAX_ATTEMPTS} attempts exhausted — pipeline failed`);
    if (lastAuditResult?.errors.length > 0) {
      console.error(`[Pipeline] Final errors (${lastAuditResult.errors.length}):`);
      lastAuditResult.errors.forEach(e => console.error(`[Pipeline]   ${e.phase}: ${e.path} — ${e.message}`));
    }
    await reportRepository.fail(sessionId);
    emit({
      type: 'pipeline_failed',
      data: {
        sessionId,
        attempts: MAX_ATTEMPTS,
        lastErrors: lastAuditResult?.errors || [],
      },
    });
    throw new PipelineError(
      `Report failed validation after ${MAX_ATTEMPTS} attempts`,
      MAX_ATTEMPTS,
    );
  }

  // Retrieves a session by ID, reconstituting the final report through the entity layer.
  async function getSession(sessionId) {
    const session = await reportRepository.findById(sessionId);
    if (session?.finalReport) {
      session.finalReport = reportFromData(session.finalReport);
    }
    return session;
  }

  // Lists recent sessions.
  async function listSessions(limit = 20) {
    return reportRepository.findAll(limit);
  }

  async function deleteSession(sessionId) {
    return reportRepository.remove(sessionId);
  }

  return { runPipeline, getSession, listSessions, deleteSession, fetchEvidence };
}

export { createResearchService };
