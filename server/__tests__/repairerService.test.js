import { describe, it, expect, vi } from 'vitest';
import { createRepairerService } from '../services/repairerService.js';

// Mock Gemini repository for schema repair tests.
function createMockGemini(response) {
  return {
    generateJson: vi.fn().mockResolvedValue(response),
    generateText: vi.fn().mockResolvedValue(''),
  };
}

function buildReport() {
  return {
    topic: 'Machine Learning',
    summary: 'Machine learning is a branch of artificial intelligence that enables systems to learn and improve from experience without being explicitly programmed for every task.',
    keyFindings: [
      { finding: 'Neural networks can approximate any continuous function given sufficient width', sourceIndex: 0, confidence: 0.9 },
      { finding: 'Gradient descent optimization enables efficient parameter learning across deep architectures', sourceIndex: 1, confidence: 0.85 },
      { finding: 'Transfer learning reduces training data requirements by leveraging pre-trained model knowledge', sourceIndex: 0, confidence: 0.8 },
    ],
    sources: [
      { title: 'Machine learning', url: 'https://en.wikipedia.org/wiki/Machine_learning', type: 'wikipedia', retrievedDate: '2026-03-02' },
      { title: 'ML Survey Paper', url: 'http://arxiv.org/abs/2301.00002', type: 'arxiv', retrievedDate: '2026-03-02' },
    ],
    methodology: 'Evidence collected from Wikipedia REST API and arXiv academic database, validated against source material.',
    confidence: 0.85,
  };
}

function buildEvidence() {
  return {
    wikipedia: [
      { title: 'Machine learning', url: 'https://en.wikipedia.org/wiki/Machine_learning', type: 'wikipedia' },
    ],
    arxiv: [
      { title: 'ML Survey Paper', url: 'http://arxiv.org/abs/2301.00002', type: 'arxiv' },
    ],
  };
}

describe('repairerService', () => {
  describe('groupErrors', () => {
    it('groups errors by phase', () => {
      const mockGemini = createMockGemini({});
      const repairer = createRepairerService(mockGemini);
      const errors = [
        { phase: 'schema', path: '/summary', message: 'too long' },
        { phase: 'grounding', path: '/sources/0/url', message: 'not found' },
        { phase: 'consistency', path: '/confidence', message: 'deviation' },
        { phase: 'schema', path: '/keyFindings', message: 'too many' },
      ];
      const grouped = repairer.groupErrors(errors);
      expect(grouped.schema).toHaveLength(2);
      expect(grouped.grounding).toHaveLength(1);
      expect(grouped.consistency).toHaveLength(1);
    });
  });

  describe('applyGroundingFixes', () => {
    it('replaces fabricated URLs with evidence URLs', () => {
      const mockGemini = createMockGemini({});
      const repairer = createRepairerService(mockGemini);
      const report = buildReport();
      report.sources[0].url = 'https://en.wikipedia.org/wiki/FakeArticle';
      const errors = [
        { phase: 'grounding', path: '/sources/0/url', message: 'not found' },
      ];
      const evidence = buildEvidence();
      const patched = repairer.applyGroundingFixes(report, errors, evidence);
      expect(patched.sources[0].url).toBe('https://en.wikipedia.org/wiki/Machine_learning');
    });
  });

  describe('applyConsistencyFixes', () => {
    it('clamps out-of-bounds sourceIndex', () => {
      const mockGemini = createMockGemini({});
      const repairer = createRepairerService(mockGemini);
      const report = buildReport();
      report.keyFindings[0].sourceIndex = 99;
      const errors = [
        { phase: 'consistency', path: '/keyFindings/0/sourceIndex', message: 'out of bounds' },
      ];
      const patched = repairer.applyConsistencyFixes(report, errors);
      expect(patched.keyFindings[0].sourceIndex).toBe(1); // clamped to sources.length - 1
    });

    it('corrects confidence deviation', () => {
      const mockGemini = createMockGemini({});
      const repairer = createRepairerService(mockGemini);
      const report = buildReport();
      report.confidence = 0.1;
      const errors = [
        { phase: 'consistency', path: '/confidence', message: 'deviation', expected: 0.85 },
      ];
      const patched = repairer.applyConsistencyFixes(report, errors);
      expect(patched.confidence).toBe(0.85);
    });

    it('fixes source type mismatch based on URL domain', () => {
      const mockGemini = createMockGemini({});
      const repairer = createRepairerService(mockGemini);
      const report = buildReport();
      report.sources[0].type = 'arxiv'; // URL is wikipedia.org
      const errors = [
        { phase: 'consistency', path: '/sources/0/type', message: 'type mismatch' },
      ];
      const patched = repairer.applyConsistencyFixes(report, errors);
      expect(patched.sources[0].type).toBe('wikipedia');
    });
  });

  describe('full repair', () => {
    it('applies grounding and consistency fixes without calling LLM', async () => {
      const mockGemini = createMockGemini({});
      const repairer = createRepairerService(mockGemini);
      const report = buildReport();
      report.sources[0].url = 'https://en.wikipedia.org/wiki/FakeArticle';
      report.keyFindings[0].sourceIndex = 99;
      const auditResult = {
        valid: false,
        errors: [
          { phase: 'grounding', path: '/sources/0/url', message: 'not found' },
          { phase: 'consistency', path: '/keyFindings/0/sourceIndex', message: 'out of bounds' },
        ],
      };
      const evidence = buildEvidence();
      const result = await repairer.repair(report, auditResult, evidence);
      expect(result.report.sources[0].url).toBe('https://en.wikipedia.org/wiki/Machine_learning');
      expect(result.report.keyFindings[0].sourceIndex).toBeLessThan(report.sources.length);
      expect(result.actions).toHaveLength(2);
      // LLM should NOT be called for non-schema errors.
      expect(mockGemini.generateJson).not.toHaveBeenCalled();
    });

    it('fixes maxLength errors deterministically without calling LLM', async () => {
      const mockGemini = createMockGemini(buildReport());
      const repairer = createRepairerService(mockGemini);
      const report = buildReport();
      report.summary = 'A'.repeat(600);
      const auditResult = {
        valid: false,
        errors: [
          { phase: 'schema', path: '/summary', message: 'must NOT have more than 500 characters', keyword: 'maxLength', params: { limit: 500 } },
        ],
      };
      const evidence = buildEvidence();
      const result = await repairer.repair(report, auditResult, evidence);
      expect(result.report.summary.length).toBeLessThanOrEqual(500);
      expect(mockGemini.generateJson).not.toHaveBeenCalled();
      expect(result.actions.some(a => a.type === 'schema-deterministic')).toBe(true);
    });

    it('calls LLM for schema errors that cannot be fixed deterministically', async () => {
      const fixedReport = buildReport();
      const mockGemini = createMockGemini(fixedReport);
      const repairer = createRepairerService(mockGemini);
      const report = buildReport();
      const auditResult = {
        valid: false,
        errors: [
          { phase: 'schema', path: '/keyFindings', message: 'must NOT have fewer than 3 items', keyword: 'minItems', params: { limit: 3 } },
        ],
      };
      const evidence = buildEvidence();
      const result = await repairer.repair(report, auditResult, evidence);
      expect(mockGemini.generateJson).toHaveBeenCalledOnce();
      expect(result.actions.some(a => a.type === 'schema')).toBe(true);
    });
  });
});
