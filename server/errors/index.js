// Custom error classes for structured error handling.
// Classes are kept here because instanceof checks are the simplest
// and most idiomatic way to identify error types in catch blocks.

class AppError extends Error {
  constructor(message, statusCode = 500, errorCode = 'INTERNAL_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

class ValidationError extends AppError {
  constructor(message, field = null) {
    super(message, 400, 'VALIDATION_ERROR');
    this.field = field;
  }
}

class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

class ExternalApiError extends AppError {
  constructor(service, message) {
    super(`${service} API error: ${message}`, 502, 'EXTERNAL_API_ERROR');
    this.service = service;
  }
}

class PipelineError extends AppError {
  constructor(message, attempts = 0) {
    super(message, 422, 'PIPELINE_ERROR');
    this.attempts = attempts;
  }
}

export { AppError, ValidationError, NotFoundError, ExternalApiError, PipelineError };
