// Report entity — factory functions for creating and reconstituting report objects.
// Returns frozen objects to enforce immutability (functional style).

function createReport({ topic, summary, keyFindings, sources, methodology, confidence }) {
  return Object.freeze({
    topic,
    summary,
    keyFindings: Object.freeze(keyFindings.map(f => Object.freeze({ ...f }))),
    sources: Object.freeze(sources.map(s => Object.freeze({ ...s }))),
    methodology,
    confidence,
    createdAt: new Date().toISOString(),
  });
}

// Reconstitutes a report from database or API data.
function reportFromData(data) {
  return Object.freeze({
    topic: data.topic,
    summary: data.summary,
    keyFindings: Object.freeze((data.keyFindings || []).map(f => Object.freeze({ ...f }))),
    sources: Object.freeze((data.sources || []).map(s => Object.freeze({ ...s }))),
    methodology: data.methodology,
    confidence: data.confidence,
    createdAt: data.createdAt || new Date().toISOString(),
  });
}

export { createReport, reportFromData };
