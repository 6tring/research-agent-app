// Research controller — HTTP handlers for the research pipeline.
// Includes an SSE endpoint for real-time pipeline streaming.
import { sendSuccess } from './BaseController.js';
import { ValidationError, NotFoundError } from '../errors/index.js';

function createResearchController(researchService) {
  // POST /research — starts a new research pipeline and streams progress via SSE.
  async function startResearch(req, res) {
    const { topic } = req.body;
    if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
      throw new ValidationError('Topic is required and must be a non-empty string', 'topic');
    }
    // Sets up SSE headers for streaming pipeline events.
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    const emit = (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    try {
      const result = await researchService.runPipeline(topic.trim(), emit);
      emit({ type: 'done', data: result });
    } catch (err) {
      emit({ type: 'error', data: { message: err.message, errorCode: err.errorCode || 'PIPELINE_ERROR' } });
    } finally {
      res.end();
    }
  }

  // GET /research/sessions — lists recent research sessions.
  async function listSessions(_req, res) {
    const sessions = await researchService.listSessions();
    sendSuccess(res, sessions);
  }

  // GET /research/sessions/:id — retrieves a specific session with full audit trail.
  async function getSession(req, res) {
    const session = await researchService.getSession(req.params.id);
    if (!session) throw new NotFoundError('Research session');
    sendSuccess(res, session);
  }

  return { startResearch, listSessions, getSession };
}

export { createResearchController };
