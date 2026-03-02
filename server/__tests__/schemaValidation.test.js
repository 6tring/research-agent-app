import { describe, it, expect } from 'vitest';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';

const schemaPath = new URL('../schemas/report.schema.json', import.meta.url).pathname;
const reportSchema = JSON.parse(readFileSync(schemaPath, 'utf-8'));

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
const validate = ajv.compile(reportSchema);

function buildValidReport() {
  return {
    topic: 'Artificial Intelligence',
    summary: 'Artificial intelligence encompasses machine learning, natural language processing, and robotics, enabling systems to perform tasks that typically require human intelligence.',
    keyFindings: [
      { finding: 'Deep learning has achieved superhuman performance in image recognition tasks since 2015', sourceIndex: 0, confidence: 0.9 },
      { finding: 'Natural language processing models can generate coherent text across multiple domains', sourceIndex: 1, confidence: 0.85 },
      { finding: 'Reinforcement learning enables autonomous decision-making in complex dynamic environments', sourceIndex: 0, confidence: 0.8 },
    ],
    sources: [
      { title: 'Artificial intelligence', url: 'https://en.wikipedia.org/wiki/Artificial_intelligence', type: 'wikipedia', retrievedDate: '2026-03-02' },
      { title: 'AI Survey', url: 'http://arxiv.org/abs/2301.00003', type: 'arxiv', retrievedDate: '2026-03-02' },
    ],
    methodology: 'Comprehensive evidence gathering from Wikipedia summaries and arXiv paper abstracts with cross-validation.',
    confidence: 0.85,
  };
}

describe('report.schema.json', () => {
  it('accepts a valid report', () => {
    const report = buildValidReport();
    const valid = validate(report);
    expect(valid).toBe(true);
  });

  it('rejects an empty object', () => {
    const valid = validate({});
    expect(valid).toBe(false);
    const requiredErrors = validate.errors.filter(e => e.keyword === 'required');
    expect(requiredErrors.length).toBeGreaterThanOrEqual(6);
  });

  it('rejects additional properties', () => {
    const report = { ...buildValidReport(), extraField: 'not allowed' };
    const valid = validate(report);
    expect(valid).toBe(false);
  });

  it('enforces summary min length (100)', () => {
    const report = buildValidReport();
    report.summary = 'x'.repeat(99);
    expect(validate(report)).toBe(false);
  });

  it('enforces summary max length (500)', () => {
    const report = buildValidReport();
    report.summary = 'x'.repeat(501);
    expect(validate(report)).toBe(false);
  });

  it('enforces keyFindings min items (3)', () => {
    const report = buildValidReport();
    report.keyFindings = report.keyFindings.slice(0, 2);
    expect(validate(report)).toBe(false);
  });

  it('enforces keyFindings max items (7)', () => {
    const report = buildValidReport();
    report.keyFindings = Array.from({ length: 8 }, (_, i) => ({
      finding: `Finding number ${i} with sufficient length to pass the minimum character requirement`,
      sourceIndex: 0,
      confidence: 0.8,
    }));
    expect(validate(report)).toBe(false);
  });

  it('enforces sources min items (2)', () => {
    const report = buildValidReport();
    report.sources = report.sources.slice(0, 1);
    expect(validate(report)).toBe(false);
  });

  it('enforces source type enum', () => {
    const report = buildValidReport();
    report.sources[0].type = 'google';
    expect(validate(report)).toBe(false);
  });

  it('enforces source URL format', () => {
    const report = buildValidReport();
    report.sources[0].url = 'not-a-url';
    expect(validate(report)).toBe(false);
  });

  it('enforces source retrievedDate format', () => {
    const report = buildValidReport();
    report.sources[0].retrievedDate = 'not-a-date';
    expect(validate(report)).toBe(false);
  });

  it('enforces confidence range 0-1', () => {
    const report = buildValidReport();
    report.confidence = 1.5;
    expect(validate(report)).toBe(false);
    report.confidence = -0.1;
    expect(validate(report)).toBe(false);
  });

  it('enforces finding confidence range 0-1', () => {
    const report = buildValidReport();
    report.keyFindings[0].confidence = 2.0;
    expect(validate(report)).toBe(false);
  });

  it('enforces finding sourceIndex as integer', () => {
    const report = buildValidReport();
    report.keyFindings[0].sourceIndex = 1.5;
    expect(validate(report)).toBe(false);
  });

  it('enforces methodology min length (50)', () => {
    const report = buildValidReport();
    report.methodology = 'Short';
    expect(validate(report)).toBe(false);
  });
});
