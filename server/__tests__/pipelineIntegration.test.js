import { describe, it, expect, vi } from 'vitest';
import { createProducerService } from '../services/producerService.js';
import { createAuditorService } from '../services/auditorService.js';
import { createRepairerService } from '../services/repairerService.js';

// Simulates the core Producer → Auditor → Repairer loop without
// network calls or database dependencies.

function buildEvidence() {
  return {
    wikipedia: [
      { title: 'Neural network', url: 'https://en.wikipedia.org/wiki/Neural_network', extract: 'A neural network is...' },
    ],
    arxiv: [
      { title: 'Deep Learning Advances', url: 'http://arxiv.org/abs/2301.00010', extract: 'This paper surveys...' },
    ],
  };
}

// A report that intentionally fails schema (summary too long) and grounding (fake URL).
function buildFailingReport() {
  return {
    topic: 'Neural Networks',
    summary: 'x'.repeat(501), // exceeds 500 char max
    keyFindings: [
      { finding: 'Neural networks use interconnected layers of nodes to process information in a hierarchical manner', sourceIndex: 0, confidence: 0.9 },
      { finding: 'Backpropagation algorithm enables efficient gradient computation for training deep networks', sourceIndex: 1, confidence: 0.85 },
      { finding: 'Convolutional neural networks excel at spatial pattern recognition in image processing tasks', sourceIndex: 0, confidence: 0.8 },
    ],
    sources: [
      { title: 'Neural network', url: 'https://en.wikipedia.org/wiki/FAKE_URL', type: 'wikipedia', retrievedDate: '2026-03-02' },
      { title: 'Deep Learning Advances', url: 'http://arxiv.org/abs/2301.00010', type: 'arxiv', retrievedDate: '2026-03-02' },
    ],
    methodology: 'Evidence collected from Wikipedia REST API and arXiv academic papers for cross-referenced analysis of neural network research.',
    confidence: 0.85,
  };
}

// A repaired version of the report that passes all audits.
function buildFixedReport() {
  return {
    topic: 'Neural Networks',
    summary: 'Neural networks are computational models inspired by biological neural networks that can learn complex patterns from data through interconnected layers of processing nodes.',
    keyFindings: [
      { finding: 'Neural networks use interconnected layers of nodes to process information in a hierarchical manner', sourceIndex: 0, confidence: 0.9 },
      { finding: 'Backpropagation algorithm enables efficient gradient computation for training deep networks', sourceIndex: 1, confidence: 0.85 },
      { finding: 'Convolutional neural networks excel at spatial pattern recognition in image processing tasks', sourceIndex: 0, confidence: 0.8 },
    ],
    sources: [
      { title: 'Neural network', url: 'https://en.wikipedia.org/wiki/Neural_network', type: 'wikipedia', retrievedDate: '2026-03-02' },
      { title: 'Deep Learning Advances', url: 'http://arxiv.org/abs/2301.00010', type: 'arxiv', retrievedDate: '2026-03-02' },
    ],
    methodology: 'Evidence collected from Wikipedia REST API and arXiv academic papers for cross-referenced analysis of neural network research.',
    confidence: 0.85,
  };
}

describe('pipeline integration', () => {
  it('detects failures on attempt 1 and self-heals on attempt 2', async () => {
    const evidence = buildEvidence();
    const failingReport = buildFailingReport();
    const fixedReport = buildFixedReport();
    // Mock Gemini: first call returns the failing report, repair call returns the fixed report.
    const mockGemini = {
      generateJson: vi.fn()
        .mockResolvedValueOnce(failingReport)   // produce call (attempt 1)
        .mockResolvedValueOnce(fixedReport),     // repair call (attempt 2)
      generateText: vi.fn(),
    };
    const producer = createProducerService(mockGemini);
    const auditor = createAuditorService();
    const repairer = createRepairerService(mockGemini);
    // Attempt 1: produce and audit.
    const attempt1Report = await producer.produce('Neural Networks', evidence);
    const attempt1Audit = auditor.audit(attempt1Report, evidence);
    expect(attempt1Audit.valid).toBe(false);
    expect(attempt1Audit.schemaValid).toBe(false); // summary too long
    expect(attempt1Audit.groundingValid).toBe(false); // fake URL
    // Attempt 2: repair and re-audit.
    const repairResult = await repairer.repair(attempt1Report, attempt1Audit, evidence);
    const attempt2Audit = auditor.audit(repairResult.report, evidence);
    expect(attempt2Audit.valid).toBe(true);
    expect(attempt2Audit.schemaValid).toBe(true);
    expect(attempt2Audit.groundingValid).toBe(true);
    expect(attempt2Audit.consistencyValid).toBe(true);
    expect(repairResult.actions.length).toBeGreaterThan(0);
  });

  it('handles reports with only grounding errors (no LLM repair needed)', async () => {
    const evidence = buildEvidence();
    const report = buildFixedReport();
    report.sources[0].url = 'https://en.wikipedia.org/wiki/WRONG';
    const mockGemini = {
      generateJson: vi.fn(),
      generateText: vi.fn(),
    };
    const auditor = createAuditorService();
    const repairer = createRepairerService(mockGemini);
    const audit1 = auditor.audit(report, evidence);
    expect(audit1.valid).toBe(false);
    expect(audit1.groundingValid).toBe(false);
    // Repair without LLM.
    const repairResult = await repairer.repair(report, audit1, evidence);
    const audit2 = auditor.audit(repairResult.report, evidence);
    expect(audit2.groundingValid).toBe(true);
    expect(mockGemini.generateJson).not.toHaveBeenCalled();
  });

  it('handles reports with only consistency errors (no LLM repair needed)', async () => {
    const evidence = buildEvidence();
    const report = buildFixedReport();
    report.keyFindings[0].sourceIndex = 99; // out of bounds
    const mockGemini = {
      generateJson: vi.fn(),
      generateText: vi.fn(),
    };
    const auditor = createAuditorService();
    const repairer = createRepairerService(mockGemini);
    const audit1 = auditor.audit(report, evidence);
    expect(audit1.consistencyValid).toBe(false);
    const repairResult = await repairer.repair(report, audit1, evidence);
    const audit2 = auditor.audit(repairResult.report, evidence);
    expect(audit2.consistencyValid).toBe(true);
    expect(mockGemini.generateJson).not.toHaveBeenCalled();
  });
});
