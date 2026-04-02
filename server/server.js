// Loads dotenv first — before any other imports that read process.env.
import dotenv from 'dotenv';
dotenv.config({ path: new URL('../.env', import.meta.url).pathname });

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createResearchRoutes } from './routes/researchRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { connectDatabase, disconnectDatabase } from './db/index.js';

const app = express();
const PORT = process.env.PORT || 3000;
const API_PREFIX = process.env.API_PREFIX || '/api';

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));

// Body parsing middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use(`${API_PREFIX}/research`, createResearchRoutes());

// 404 handler for undefined routes
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

// Initialize database
await connectDatabase();

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n${signal} received, shutting down gracefully...`);
  await disconnectDatabase();
  server.close(() => process.exit(0));
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Start server (always last)
const server = app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  console.log(`API available at http://localhost:${PORT}${API_PREFIX}`);
});

export { app }; // export for testing
