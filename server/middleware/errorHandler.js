import { AppError } from '../errors/index.js';

// Centralized error handler — must be registered last in the middleware stack.
function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
      errorCode: err.errorCode,
    });
  }
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    errorCode: 'INTERNAL_ERROR',
  });
}

// 404 handler for undefined routes.
function notFoundHandler(_req, res) {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    errorCode: 'NOT_FOUND',
  });
}

export { errorHandler, notFoundHandler };
