// Converts a stored MongoDB session document into the synthetic events array
// and report object that the existing view components expect. This allows
// loaded past sessions to render in all six views without any component changes.

function sessionToEvents(session) {
  const events = [];

  events.push({ type: 'session_created', data: { sessionId: session._id } });

  if (session.evidence) {
    events.push({
      type: 'evidence_fetched',
      data: {
        wikipediaCount: session.evidence.wikipedia?.length || 0,
        arxivCount: session.evidence.arxiv?.length || 0,
      },
    });
  }

  const maxAttempts = session.totalAttempts || session.attempts?.length || 0;

  for (const attempt of (session.attempts || [])) {
    events.push({
      type: 'attempt_start',
      data: { attempt: attempt.attemptNumber, maxAttempts },
    });

    if (attempt.auditResult) {
      const errors = attempt.auditResult.errors || [];
      const schemaErrors = errors.filter(e => e.phase === 'schema');
      const groundingErrors = errors.filter(e => e.phase === 'grounding');
      const consistencyErrors = errors.filter(e => e.phase === 'consistency');

      events.push({
        type: 'audit_complete',
        data: {
          attempt: attempt.attemptNumber,
          valid: attempt.auditResult.valid,
          schemaValid: schemaErrors.length === 0,
          groundingValid: groundingErrors.length === 0,
          consistencyValid: consistencyErrors.length === 0,
          errorCount: errors.length,
          errors,
        },
      });
    }

    if (attempt.repairActions?.length > 0) {
      events.push({
        type: 'repair_complete',
        data: {
          attempt: attempt.attemptNumber,
          actions: attempt.repairActions,
        },
      });
    }
  }

  if (session.status === 'completed') {
    events.push({ type: 'pipeline_complete', data: { report: session.finalReport } });
    events.push({ type: 'done', data: { report: session.finalReport } });
  } else if (session.status === 'failed') {
    events.push({ type: 'pipeline_failed', data: { attempts: maxAttempts } });
  }

  return { events, report: session.finalReport || null };
}

export { sessionToEvents };
