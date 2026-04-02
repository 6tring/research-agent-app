// Route factory — *** composition root *** that wires the full dependency chain.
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
  // Composition root — swap any dependency in one place and it propagates through the entire chain
  // Repositories - no dependencies, wrap external APIs or database independently 
  const wikipediaRepository = createWikipediaRepository();
  const arxivRepository = createArxivRepository();
  const geminiRepository = createGeminiRepository();
  const reportRepository = createReportRepository();
  // Services - passed dependencies where applies 
  const producerService = createProducerService(geminiRepository);
  const auditorService = createAuditorService();
  const repairerService = createRepairerService(geminiRepository);
  const researchService = createResearchService( 
    // accepts all 6 dependencies – except geminiRepository because 
    // that's passed to producer and repairer services
    producerService,
    auditorService,
    repairerService,
    wikipediaRepository,
    arxivRepository,
    reportRepository,
  );
  // Controller
  const controller = createResearchController(researchService); // composition root base
  // Routes
  router.post('/', asyncHandler(controller.startResearch)); // asyncHandler() default error handler
  router.get('/sessions', asyncHandler(controller.listSessions));
  router.get('/sessions/:id', asyncHandler(controller.getSession));
  router.delete('/sessions/:id', asyncHandler(controller.deleteSession));
  return router;
}

export { createResearchRoutes };
