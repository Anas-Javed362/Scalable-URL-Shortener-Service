'use strict';

const { validationResult } = require('express-validator');
const logger = require('../config/logger');

/**
 * Middleware that intercepts express-validator errors and returns a
 * structured 422 response before proceeding to the route handler.
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    logger.warn(`Validation failed for ${req.method} ${req.originalUrl}`, {
      errors: errors.array(),
    });
    return res.status(422).json({
      success: false,
      error: 'Validation failed.',
      details: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

/**
 * Global error handler middleware (must be registered LAST in Express).
 * Formats all thrown/passed errors into a consistent JSON shape.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal Server Error';

  // Log 5xx errors as error level, 4xx as warn
  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} -> ${statusCode}`, {
      error: message,
      stack: err.stack,
    });
  } else {
    logger.warn(`${req.method} ${req.originalUrl} -> ${statusCode}`, { error: message });
  }

  return res.status(statusCode).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = { handleValidationErrors, errorHandler };
