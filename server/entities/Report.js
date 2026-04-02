// Report entity — factory functions for creating and reconstituting report objects.
// Returns frozen objects to enforce immutability (functional style).
//
// ENTITY vs REPOSITORY vs SERVICE — how to tell them apart:
//
//   Entity (this file):  Defines WHAT a thing IS — its fields, shape, and
//     structural constraints (e.g. Object.freeze for immutability). Has zero
//     dependencies on databases, APIs, or external systems.
//
//     Entities can also contain OBJECT-LEVEL business logic — rules a single
//     entity enforces on itself, like validation ("title can't be empty") or
//     state transitions ("completed tasks can't go back to pending"). See
//     js-class-task-app's Task entity for a richer example. This Report entity
//     is a "thin" entity — it only defines data shape with no self-enforced
//     business rules.
//
//   Repository layer:  Defines WHERE and HOW data is stored or fetched —
//     database queries, API calls, storage details. The Mongoose schemas in
//     reportRepository.js describe database document structure (a storage
//     concern), while this entity describes the business object shape (a
//     domain concern). Both define "data structure" but for different audiences.
//     In strict layered architecture, the repository calls entity functions
//     (e.g. reportFromData) to reconstitute business objects from raw database
//     rows before returning them to the service layer.
//
//   Service layer:  Defines WORKFLOW business logic — rules that require
//     coordinating multiple entities, repositories, or external systems.
//     "Gather evidence, generate report, audit, retry up to 3 times" is a
//     workflow decision no single entity can enforce alone.
//
//     Simple test: can a single entity enforce this rule by itself?
//       Yes → entity.  No (needs multiple things) → service.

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
// Template utility — available for future endpoints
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
