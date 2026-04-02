// Shared response helpers and async error wrapper.
// Exported as plain functions — concrete controllers import what they need.

function sendSuccess(res, data) { // Convenience helpers — available for future endpoints

  res.json({ success: true, data });
}

function sendCreated(res, data) { // Convenience helper — available for future endpoints

  res.status(201).json({ success: true, data });
}

function sendNoContent(res) {
  res.status(204).end();
}

// Wraps async route handlers so rejected promises are forwarded to
// the centralized error handler instead of crashing the process.
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export { sendSuccess, sendCreated, sendNoContent, asyncHandler };
