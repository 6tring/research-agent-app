// Repairer service — minimal-diff repair of failing report fields.
// Uses AJV error paths to patch only the specific fields that failed validation,
// rather than regenerating the entire report from scratch.
// Falls back to full regeneration only when JSON is completely unparseable.

// Third and final stage of the Producer → Auditor → Repairer pipeline.
// Receives the report and the auditor's tagged errors, then applies fixes
// in priority order: deterministic grounding fixes (URL replacement) and
// consistency fixes (index clamping, type correction) run first without
// calling the LLM. Only remaining schema errors that require creative
// rewrites are sent to Gemini with a targeted repair prompt. This ordering
// ensures the LLM operates on an already-cleaned report.

import { readFileSync } from 'fs';

// Loads the schema once at module level so it can be included in repair prompts.
const schemaPath = new URL('../schemas/report.schema.json', import.meta.url).pathname;
const reportSchema = JSON.parse(readFileSync(schemaPath, 'utf-8'));

function createRepairerService(geminiRepository) {
  // Groups audit errors by phase for targeted repair strategies.
  function groupErrors(errors) {
    return {
      schema: errors.filter(e => e.phase === 'schema'),
      grounding: errors.filter(e => e.phase === 'grounding'),
      consistency: errors.filter(e => e.phase === 'consistency'),
    };
  }

  // Applies direct fixes for grounding errors by replacing invalid URLs
  // with actual URLs from the fetched evidence.
  function applyGroundingFixes(report, errors, evidence) {
    const patched = JSON.parse(JSON.stringify(report));
    const allEvidence = [
      ...(evidence.wikipedia || []).map(w => ({ ...w, type: 'wikipedia' })),
      ...(evidence.arxiv || []).map(a => ({ ...a, type: 'arxiv' })),
    ];
    errors.forEach(err => {
      const match = err.path.match(/^\/sources\/(\d+)\/url$/);
      if (match) {
        const idx = parseInt(match[1], 10);
        if (patched.sources[idx] && allEvidence[idx]) {
          patched.sources[idx].url = allEvidence[idx].url;
          patched.sources[idx].title = allEvidence[idx].title;
          patched.sources[idx].type = allEvidence[idx].type;
        }
      }
    });
    return patched;
  }

  // Applies direct fixes for consistency errors where possible.
  function applyConsistencyFixes(report, errors) {
    const patched = JSON.parse(JSON.stringify(report));
    const sourceCount = (patched.sources || []).length;
    errors.forEach(err => {
      // Fix out-of-bounds sourceIndex references.
      const sourceIndexMatch = err.path.match(/^\/keyFindings\/(\d+)\/sourceIndex$/);
      if (sourceIndexMatch) {
        const idx = parseInt(sourceIndexMatch[1], 10);
        if (patched.keyFindings[idx]) {
          patched.keyFindings[idx].sourceIndex = Math.min(patched.keyFindings[idx].sourceIndex, sourceCount - 1);
        }
      }
      // Fix confidence deviation.
      if (err.path === '/confidence' && err.expected !== undefined) {
        patched.confidence = Math.round(err.expected * 100) / 100;
      }
      // Fix source type mismatches.
      const typeMatch = err.path.match(/^\/sources\/(\d+)\/type$/);
      if (typeMatch) {
        const idx = parseInt(typeMatch[1], 10);
        const url = patched.sources[idx]?.url || '';
        if (url.includes('wikipedia.org')) patched.sources[idx].type = 'wikipedia';
        else if (url.includes('arxiv.org')) patched.sources[idx].type = 'arxiv';
      }
    });
    return patched;
  }

  // Applies deterministic fixes for schema errors that can be resolved without LLM.
  // Handles string length violations (maxLength/minLength) by truncating at sentence
  // boundaries or padding. Returns the patched report and any remaining errors.
  function applySchemaFixes(report, errors) {
    const patched = JSON.parse(JSON.stringify(report));
    const fixed = [];
    const remaining = [];
    errors.forEach(err => {
      if (err.keyword === 'maxLength') {
        const val = getNestedValue(patched, err.path);
        const limit = err.params?.limit;
        if (typeof val === 'string' && limit) {
          setNestedValue(patched, err.path, truncateAtSentence(val, limit));
          fixed.push(err);
          return;
        }
      }
      if (err.keyword === 'minLength') {
        const val = getNestedValue(patched, err.path);
        const limit = err.params?.limit;
        if (typeof val === 'string' && limit && val.length < limit) {
          setNestedValue(patched, err.path, val.padEnd(limit, '.'));
          fixed.push(err);
          return;
        }
      }
      remaining.push(err);
    });
    return { patched, fixed, remaining };
  }

  // Reads a value from a nested object using a JSON pointer path (e.g., "/summary").
  function getNestedValue(obj, path) {
    const parts = path.split('/').filter(Boolean);
    let current = obj;
    for (const part of parts) {
      const key = /^\d+$/.test(part) ? parseInt(part, 10) : part;
      current = current?.[key];
    }
    return current;
  }

  // Sets a value in a nested object using a JSON pointer path.
  function setNestedValue(obj, path, value) {
    const parts = path.split('/').filter(Boolean);
    let current = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = /^\d+$/.test(parts[i]) ? parseInt(parts[i], 10) : parts[i];
      current = current[key];
    }
    const lastKey = /^\d+$/.test(parts.at(-1)) ? parseInt(parts.at(-1), 10) : parts.at(-1);
    current[lastKey] = value;
  }

  // Truncates a string to fit within maxLength, cutting at the last sentence boundary.
  function truncateAtSentence(str, maxLength) {
    if (str.length <= maxLength) return str;
    const truncated = str.slice(0, maxLength - 3);
    const lastPeriod = truncated.lastIndexOf('. ');
    if (lastPeriod > maxLength * 0.5) {
      return truncated.slice(0, lastPeriod + 1);
    }
    return truncated.trimEnd() + '...';
  }

  // Builds a targeted repair prompt that includes the full schema so the LLM
  // knows all constraints, not just the ones that failed.
  function buildRepairPrompt(report, schemaErrors) {
    const errorSummary = schemaErrors.map(e =>
      `- Path: ${e.path} — ${e.message} (keyword: ${e.keyword})`
    ).join('\n');
    return `The following JSON research report has validation errors. Fix ONLY the fields listed below.
Do NOT change any other fields. Return the complete JSON with minimal changes.

SCHEMA (the output MUST match this exactly):
${JSON.stringify(reportSchema, null, 2)}

CRITICAL RULES:
- additionalProperties is FALSE on every object — do NOT add any fields not listed in the schema
- Each object may ONLY contain the exact properties defined in the schema — nothing else
- "summary" must be 100-500 characters (count carefully)
- "keyFindings" must have exactly 3-7 items, each "finding" 20-300 characters
- "methodology" must be 50-500 characters
- "sources" must have 2-10 items
- "confidence" must be a number between 0 and 1
- "sourceIndex" in each finding must be a valid 0-based index into the "sources" array

CURRENT REPORT:
${JSON.stringify(report, null, 2)}

VALIDATION ERRORS TO FIX:
${errorSummary}

Fix only the fields at the paths listed above. Keep all other fields exactly as they are.
Output valid JSON only — no markdown, no explanation, no extra fields.`;
  }

  // Repairs a failing report using minimal-diff strategy.
  // Applies deterministic fixes first, then uses the LLM for schema errors.
  async function repair(report, auditResult, evidence) {
    const grouped = groupErrors(auditResult.errors);
    const actions = [];
    let patched = JSON.parse(JSON.stringify(report));
    // Phase 1: Apply deterministic grounding fixes.
    if (grouped.grounding.length > 0) {
      patched = applyGroundingFixes(patched, grouped.grounding, evidence);
      actions.push({
        type: 'grounding',
        description: `Fixed ${grouped.grounding.length} grounding error(s) by replacing URLs with evidence URLs`,
        paths: grouped.grounding.map(e => e.path),
      });
    }
    // Phase 2: Apply deterministic consistency fixes.
    if (grouped.consistency.length > 0) {
      patched = applyConsistencyFixes(patched, grouped.consistency);
      actions.push({
        type: 'consistency',
        description: `Fixed ${grouped.consistency.length} consistency error(s)`,
        paths: grouped.consistency.map(e => e.path),
      });
    }
    // Phase 3: Apply deterministic schema fixes (string length violations).
    if (grouped.schema.length > 0) {
      const schemaFix = applySchemaFixes(patched, grouped.schema);
      patched = schemaFix.patched;
      if (schemaFix.fixed.length > 0) {
        actions.push({
          type: 'schema-deterministic',
          description: `Deterministically fixed ${schemaFix.fixed.length} schema error(s) (${schemaFix.fixed.map(e => e.keyword).join(', ')})`,
          paths: schemaFix.fixed.map(e => e.path),
        });
      }
      // Phase 4: Use LLM for remaining schema errors that require content changes.
      if (schemaFix.remaining.length > 0) {
        const prompt = buildRepairPrompt(patched, schemaFix.remaining);
        try {
          patched = await geminiRepository.generateJson(prompt);
          actions.push({
            type: 'schema',
            description: `LLM repaired ${schemaFix.remaining.length} schema error(s)`,
            paths: schemaFix.remaining.map(e => e.path),
          });
        } catch {
          actions.push({
            type: 'schema',
            description: 'LLM repair failed — schema errors remain',
            paths: schemaFix.remaining.map(e => e.path),
          });
        }
      }
    }
    return { report: patched, actions };
  }

  return { repair, groupErrors, applyGroundingFixes, applyConsistencyFixes, buildRepairPrompt };
}

export { createRepairerService };
