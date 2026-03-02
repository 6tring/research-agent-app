// Report repository — MongoDB CRUD for persisting research reports and audit trails.
import mongoose from 'mongoose';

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

  return { create, findById, findAll, addAttempt, updateEvidence, complete, fail };
}

export { createReportRepository };
