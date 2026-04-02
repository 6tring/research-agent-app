// Producer service — builds structured prompts from fetched evidence and 
// calls the LLM to generate a JSON research report matching the schema.

// Producer service — first stage of the Producer → Auditor → Repairer pipeline.
// Turns raw evidence into a structured JSON report via the LLM. Builds a prompt
// with Wikipedia/arXiv evidence and the full JSON Schema, then calls Gemini.
// Does NOT validate (auditor's job) or fix errors (repairer's job).
// The orchestrator (researchService) decides when to call produce()
// and what to do with the result.

import { readFileSync } from 'fs';

// Loads the schema once at module level for inclusion in prompts.
const schemaPath = new URL('../schemas/report.schema.json', import.meta.url).pathname;
const reportSchema = JSON.parse(readFileSync(schemaPath, 'utf-8'));

function createProducerService(geminiRepository) {
  // Builds the LLM prompt with fetched evidence and schema requirements.
  function buildPrompt(topic, evidence) {
    const today = new Date().toISOString().split('T')[0];
    const wikiSources = evidence.wikipedia.map((w, i) =>
      `[Wikipedia ${i + 1}] "${w.title}"\nURL: ${w.url}\nSummary: ${w.extract}`
    ).join('\n\n');
    const arxivSources = evidence.arxiv.map((a, i) =>
      `[arXiv ${i + 1}] "${a.title}"\nURL: ${a.url}\nAuthors: ${a.authors?.join(', ') || 'Unknown'}\nAbstract: ${a.extract}`
    ).join('\n\n');
    return `Generate a research report about "${topic}" using ONLY the evidence provided below.

EVIDENCE:
${wikiSources}

${arxivSources}

SCHEMA (the output MUST match this exactly):
${JSON.stringify(reportSchema, null, 2)}

CRITICAL RULES:
- additionalProperties is FALSE on every object — do NOT add any fields not listed in the schema
- Each object may ONLY contain the exact properties defined in the schema — nothing else
- "topic" must be "${topic}"
- "summary" must be 100-500 characters (this is strict — count carefully)
- "keyFindings" must have exactly 3-7 items
- Each finding's "sourceIndex" must be a valid index into the "sources" array (0-based)
- Each finding's "finding" must be 20-300 characters
- Each finding's "confidence" must be a number between 0 and 1
- "sources" must include ONLY URLs from the evidence above — do not invent URLs
- Each source "type" must be either "wikipedia" or "arxiv"
- Each source "retrievedDate" must be "${today}"
- "methodology" must be 50-500 characters
- "confidence" must be a number between 0 and 1

Output valid JSON only — no markdown, no explanation, no extra fields.`;
  }

  // Generates a research report from evidence using the LLM.
  async function produce(topic, evidence) {
    const prompt = buildPrompt(topic, evidence);
    const report = await geminiRepository.generateJson(prompt);
    return report;
  }

  return { produce, buildPrompt };
}

export { createProducerService };
