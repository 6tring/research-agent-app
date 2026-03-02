// Route factory — composition root that wires the full dependency chain.
// This is the single location where all layers are connected.
//
// Dependency chain: Repositories → Services → Controller → Routes
// Each layer receives its dependencies as parameters (manual DI).
import { Router } from 'express';
import { asyncHandler } from '../controllers/BaseController.js';
import { createWikipediaRepository } from '../repositories/wikipediaRepository.js';
import { createArxivRepository } from '../repositories/arxivRepository.js';
import { createGeminiRepository } from '../repositories/geminiRepository.js';
import { createReportRepository } from '../repositories/reportRepository.js';
import { createProducerService } from '../services/producerService.js';
import { createAuditorService } from '../services/auditorService.js';
import { createRepairerService } from '../services/repairerService.js';
import { createResearchService } from '../services/researchService.js';
import { createResearchController } from '../controllers/researchController.js';

function createResearchRoutes() {
  const router = Router();
  // Repositories
  const wikipediaRepository = createWikipediaRepository();
  const arxivRepository = createArxivRepository();
  const geminiRepository = createGeminiRepository();
  const reportRepository = createReportRepository();
  // Services
  const producerService = createProducerService(geminiRepository);
  const auditorService = createAuditorService();
  const repairerService = createRepairerService(geminiRepository);
  const researchService = createResearchService(
    producerService,
    auditorService,
    repairerService,
    wikipediaRepository,
    arxivRepository,
    reportRepository,
  );
  // Controller
  const controller = createResearchController(researchService);
  // Routes
  router.post('/', asyncHandler(controller.startResearch));
  router.get('/sessions', asyncHandler(controller.listSessions));
  router.get('/sessions/:id', asyncHandler(controller.getSession));
  return router;
}

export { createResearchRoutes };
