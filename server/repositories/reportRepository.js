// Report repository — MongoDB CRUD for persisting research reports and audit trails.
// This is the only true "repository" in the traditional sense: it interacts with
// the database. The other files in this directory (arxiv, gemini, wikipedia) are
// external API clients grouped here under a broadened interpretation of the
// repository pattern, where "repository" means "any external data source" rather
// than strictly "database access."
import mongoose from 'mongoose';

// Schemas are defined here (not in a separate models/ directory) because they
// are implementation details of this repository — no other file needs access
// to them. In larger apps with shared models, a separate models/ directory
// would make sense.
const attemptSchema = new mongoose.Schema({
  attemptNumber: { type: Number, required: true },
  report: { type: mongoose.Schema.Types.Mixed },
  auditResult: {
    valid: Boolean,
    errors: [{ type: mongoose.Schema.Types.Mixed }],
  },
  repairActions: [{ type: mongoose.Schema.Types.Mixed }],
  timestamp: { type: Date, default: Date.now },
}, { _id: false });

const researchSessionSchema = new mongoose.Schema({
  topic: { type: String, required: true },
  status: {
    type: String,
    enum: ['in_progress', 'completed', 'failed'],
    default: 'in_progress',
  },
  finalReport: { type: mongoose.Schema.Types.Mixed },
  attempts: [attemptSchema],
  evidence: {
    wikipedia: [{ type: mongoose.Schema.Types.Mixed }],
    arxiv: [{ type: mongoose.Schema.Types.Mixed }],
  },
  totalAttempts: { type: Number, default: 0 },
}, { timestamps: true });

const ResearchSession = mongoose.model('ResearchSession', researchSessionSchema);

// Factory function instantiated once in researchRoutes.js (composition root)
// and injected into researchService. All 7 methods are actively used by the
// service layer: create, findById, findAll, addAttempt, updateEvidence,
// complete, and fail.
function createReportRepository() {
  async function create(topic) {
    const session = new ResearchSession({ topic });
    await session.save();
    return session.toObject();
  }

  async function findById(id) {
    const session = await ResearchSession.findById(id).lean();
    return session || null;
  }

  async function findAll(limit = 20) {
    return ResearchSession.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

  async function addAttempt(sessionId, attemptData) {
    const session = await ResearchSession.findById(sessionId);
    if (!session) return null;
    session.attempts.push(attemptData);
    session.totalAttempts = session.attempts.length;
    await session.save();
    return session.toObject();
  }

  async function updateEvidence(sessionId, evidence) {
    return ResearchSession.findByIdAndUpdate(
      sessionId,
      { evidence },
      { new: true }
    ).lean();
  }

  async function complete(sessionId, finalReport) {
    return ResearchSession.findByIdAndUpdate(
      sessionId,
      { status: 'completed', finalReport },
      { new: true }
    ).lean();
  }

  async function fail(sessionId) {
    return ResearchSession.findByIdAndUpdate(
      sessionId,
      { status: 'failed' },
      { new: true }
    ).lean();
  }

  async function remove(sessionId) {
    return ResearchSession.findByIdAndDelete(sessionId).lean();
  }

  return { create, findById, findAll, addAttempt, updateEvidence, complete, fail, remove };
}

export { createReportRepository };
