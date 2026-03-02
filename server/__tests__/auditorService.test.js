import { describe, it, expect } from 'vitest';
import { createAuditorService } from '../services/auditorService.js';

const auditor = createAuditorService();

// Builds a valid report that passes all three audit phases.
function buildValidReport() {
  return {
    topic: 'Quantum Computing',
    summary: 'Quantum computing leverages quantum mechanical phenomena such as superposition and entanglement to process information in fundamentally new ways compared to classical computers.',
    keyFindings: [
      { finding: 'Quantum bits can exist in superposition states enabling parallel computation paths', sourceIndex: 0, confidence: 0.9 },
      { finding: 'Quantum entanglement enables correlated measurements across qubits at arbitrary distances', sourceIndex: 1, confidence: 0.85 },
      { finding: 'Current quantum computers face significant decoherence challenges limiting practical applications', sourceIndex: 0, confidence: 0.8 },
    ],
    sources: [
      { title: 'Quantum computing', url: 'https://en.wikipedia.org/wiki/Quantum_computing', type: 'wikipedia', retrievedDate: '2026-03-02' },
      { title: 'Quantum Computing Overview', url: 'http://arxiv.org/abs/2301.00001', type: 'arxiv', retrievedDate: '2026-03-02' },
    ],
    methodology: 'Evidence gathered from Wikipedia REST API summaries and arXiv academic paper abstracts, cross-referenced for consistency.',
    confidence: 0.85,
  };
}

function buildEvidence() {
  return {
    wikipedia: [
      { title: 'Quantum computing', url: 'https://en.wikipedia.org/wiki/Quantum_computing', extract: 'Quantum computing...' },
    ],
    arxiv: [
      { title: 'Quantum Computing Overview', url: 'http://arxiv.org/abs/2301.00001', extract: 'Abstract...' },
    ],
  };
}

describe('auditorService', () => {
  describe('full audit', () => {
    it('passes a valid report', () => {
      const report = buildValidReport();
      const evidence = buildEvidence();
      const result = auditor.audit(report, evidence);
      expect(result.valid).toBe(true);
      expect(result.schemaValid).toBe(true);
      expect(result.groundingValid).toBe(true);
      expect(result.consistencyValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('schema validation', () => {
    it('catches missing required fields', () => {
      const result = auditor.validateSchema({});
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      const missingFields = result.errors.filter(e => e.keyword === 'required');
      expect(missingFields.length).toBeGreaterThan(0);
    });

    it('catches summary exceeding max length', () => {
      const report = buildValidReport();
      report.summary = 'x'.repeat(501);
      const result = auditor.validateSchema(report);
      expect(result.valid).toBe(false);
      const summaryError = result.errors.find(e => e.path === '/summary');
      expect(summaryError).toBeDefined();
    });

    it('catches summary below min length', () => {
      const report = buildValidReport();
      report.summary = 'Too short';
      const result = auditor.validateSchema(report);
      expect(result.valid).toBe(false);
    });

    it('catches too many key findings', () => {
      const report = buildValidReport();
      report.keyFindings = Array.from({ length: 8 }, (_, i) => ({
        finding: `Finding ${i} with enough characters to pass the minimum length requirement here`,
        sourceIndex: 0,
        confidence: 0.8,
      }));
      const result = auditor.validateSchema(report);
      expect(result.valid).toBe(false);
      const arrayError = result.errors.find(e => e.path === '/keyFindings');
      expect(arrayError).toBeDefined();
    });

    it('catches too few key findings', () => {
      const report = buildValidReport();
      report.keyFindings = [
        { finding: 'Only one finding which is not enough items for the array', sourceIndex: 0, confidence: 0.8 },
      ];
      const result = auditor.validateSchema(report);
      expect(result.valid).toBe(false);
    });

    it('catches invalid source type enum', () => {
      const report = buildValidReport();
      report.sources[0].type = 'google';
      const result = auditor.validateSchema(report);
      expect(result.valid).toBe(false);
    });

    it('catches invalid URL format', () => {
      const report = buildValidReport();
      report.sources[0].url = 'not-a-url';
      const result = auditor.validateSchema(report);
      expect(result.valid).toBe(false);
    });

    it('catches confidence out of range', () => {
      const report = buildValidReport();
      report.confidence = 1.5;
      const result = auditor.validateSchema(report);
      expect(result.valid).toBe(false);
    });
  });

  describe('grounding validation', () => {
    it('passes when all source URLs match evidence', () => {
      const report = buildValidReport();
      const evidence = buildEvidence();
      const result = auditor.validateGrounding(report, evidence);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('catches fabricated URLs not in evidence', () => {
      const report = buildValidReport();
      report.sources[0].url = 'https://en.wikipedia.org/wiki/FakeArticle';
      const evidence = buildEvidence();
      const result = auditor.validateGrounding(report, evidence);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].phase).toBe('grounding');
      expect(result.errors[0].path).toBe('/sources/0/url');
    });
  });

  describe('consistency validation', () => {
    it('passes when sourceIndex values are within bounds', () => {
      const report = buildValidReport();
      const result = auditor.validateConsistency(report);
      expect(result.valid).toBe(true);
    });

    it('catches out-of-bounds sourceIndex', () => {
      const report = buildValidReport();
      report.keyFindings[0].sourceIndex = 99;
      const result = auditor.validateConsistency(report);
      expect(result.valid).toBe(false);
      expect(result.errors[0].path).toBe('/keyFindings/0/sourceIndex');
    });

    it('catches confidence deviation from finding average', () => {
      const report = buildValidReport();
      report.confidence = 0.1;
      report.keyFindings.forEach(f => { f.confidence = 0.9; });
      const result = auditor.validateConsistency(report);
      expect(result.valid).toBe(false);
      const confError = result.errors.find(e => e.path === '/confidence');
      expect(confError).toBeDefined();
    });

    it('catches source type not matching URL domain', () => {
      const report = buildValidReport();
      report.sources[0].type = 'arxiv'; // URL is wikipedia.org
      const result = auditor.validateConsistency(report);
      expect(result.valid).toBe(false);
    });
  });
});
