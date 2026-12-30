const AppError = require('../utils/AppError');
const { sendError } = require('../utils/apiResponse');
const { env } = require('../config/env');

function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let code = err.code || 'INTERNAL_ERROR';
  let errors = err.errors || [];

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value provided for "${err.path}".`;
    code = 'INVALID_ID';
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `A record with this ${duplicateField} already exists.`;
    code = 'DUPLICATE_KEY';
  }

  // Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed.';
    code = 'VALIDATION_ERROR';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Hide unexpected stack traces and internal DB errors in production
  if (!err.isOperational && statusCode === 500) {
    console.error('[ServerError]', err);
    if (env.nodeEnv === 'production') {
      message = 'An unexpected server error occurred.';
    }
  }

  return sendError(res, { statusCode, message, code, errors });
}

module.exports = { notFound, errorHandler };
