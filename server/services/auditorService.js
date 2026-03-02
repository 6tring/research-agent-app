// Auditor service — three-phase validation of LLM-generated research reports.
// Phase 1: Schema validation (AJV)
// Phase 2: Grounding validation (source URLs match actual API responses)
// Phase 3: Consistency validation (cross-field integrity checks)
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';

const schemaPath = new URL('../schemas/report.schema.json', import.meta.url).pathname;
const reportSchema = JSON.parse(readFileSync(schemaPath, 'utf-8'));

function createAuditorService() {
  const ajv = new Ajv({ allErrors: true, verbose: true });
  addFormats(ajv);
  const validate = ajv.compile(reportSchema);

  // Phase 1: Validates the report against the JSON Schema.
  // Returns an array of error objects with instancePath for targeted repair.
  function validateSchema(report) {
    const valid = validate(report);
    if (valid) return { valid: true, errors: [] };
    return {
      valid: false,
      errors: validate.errors.map(err => ({
        phase: 'schema',
        path: err.instancePath || '/',
        message: err.message,
        keyword: err.keyword,
        params: err.params,
      })),
    };
  }

  // Phase 2: Checks that every source URL in the report actually appears
  // in the evidence fetched from Wikipedia/arXiv APIs.
  function validateGrounding(report, evidence) {
    const knownUrls = new Set();
    (evidence.wikipedia || []).forEach(w => knownUrls.add(w.url));
    (evidence.arxiv || []).forEach(a => knownUrls.add(a.url));
    const errors = [];
    (report.sources || []).forEach((source, i) => {
      if (!knownUrls.has(source.url)) {
        errors.push({
          phase: 'grounding',
          path: `/sources/${i}/url`,
          message: `Source URL "${source.url}" not found in fetched evidence`,
          actual: source.url,
          knownUrls: [...knownUrls],
        });
      }
    });
    return { valid: errors.length === 0, errors };
  }

  // Phase 3: Cross-field consistency checks that JSON Schema cannot express.
  function validateConsistency(report) {
    const errors = [];
    const sourceCount = (report.sources || []).length;
    // Each finding's sourceIndex must point to a valid source.
    (report.keyFindings || []).forEach((finding, i) => {
      if (finding.sourceIndex >= sourceCount) {
        errors.push({
          phase: 'consistency',
          path: `/keyFindings/${i}/sourceIndex`,
          message: `sourceIndex ${finding.sourceIndex} exceeds sources array length (${sourceCount})`,
          actual: finding.sourceIndex,
          maxValid: sourceCount - 1,
        });
      }
    });
    // Overall confidence should be reasonable relative to individual finding confidences.
    if (report.keyFindings && report.keyFindings.length > 0 && report.confidence !== undefined) {
      const avgFindingConfidence = report.keyFindings.reduce((sum, f) => sum + (f.confidence || 0), 0) / report.keyFindings.length;
      const diff = Math.abs(report.confidence - avgFindingConfidence);
      if (diff > 0.3) {
        errors.push({
          phase: 'consistency',
          path: '/confidence',
          message: `Overall confidence (${report.confidence}) deviates significantly from average finding confidence (${avgFindingConfidence.toFixed(2)})`,
          actual: report.confidence,
          expected: avgFindingConfidence,
        });
      }
    }
    // Source types must match their URLs.
    (report.sources || []).forEach((source, i) => {
      if (source.type === 'wikipedia' && source.url && !source.url.includes('wikipedia.org')) {
        errors.push({
          phase: 'consistency',
          path: `/sources/${i}/type`,
          message: `Source type is "wikipedia" but URL does not contain wikipedia.org`,
        });
      }
      if (source.type === 'arxiv' && source.url && !source.url.includes('arxiv.org')) {
        errors.push({
          phase: 'consistency',
          path: `/sources/${i}/type`,
          message: `Source type is "arxiv" but URL does not contain arxiv.org`,
        });
      }
    });
    return { valid: errors.length === 0, errors };
  }

  // Runs all three validation phases and returns a combined result.
  function audit(report, evidence) {
    const schemaResult = validateSchema(report);
    console.log(`[Auditor] Schema: ${schemaResult.valid ? 'PASS' : `FAIL (${schemaResult.errors.length} errors)`}`);
    if (!schemaResult.valid) {
      schemaResult.errors.forEach(e => console.log(`[Auditor]   ${e.path} — ${e.message} (${e.keyword})`));
    }
    const groundingResult = report.sources ? validateGrounding(report, evidence) : { valid: true, errors: [] };
    console.log(`[Auditor] Grounding: ${groundingResult.valid ? 'PASS' : `FAIL (${groundingResult.errors.length} errors)`}`);
    const consistencyResult = validateConsistency(report);
    console.log(`[Auditor] Consistency: ${consistencyResult.valid ? 'PASS' : `FAIL (${consistencyResult.errors.length} errors)`}`);
    const allErrors = [
      ...schemaResult.errors,
      ...groundingResult.errors,
      ...consistencyResult.errors,
    ];
    return {
      valid: allErrors.length === 0,
      schemaValid: schemaResult.valid,
      groundingValid: groundingResult.valid,
      consistencyValid: consistencyResult.valid,
      errors: allErrors,
    };
  }

  return { audit, validateSchema, validateGrounding, validateConsistency };
}

export { createAuditorService };
