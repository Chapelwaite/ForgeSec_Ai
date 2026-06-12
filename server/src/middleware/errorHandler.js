'use strict';

const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');
const { env } = require('../config/env');

// 404 fallthrough
function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// Central error handler. Always responds with { message, errors: [] }.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || [];

  // Prisma known errors -> friendly responses
  if (err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with that value already exists';
    errors = (err.meta?.target || []).map((field) => ({ field, message: 'must be unique' }));
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Record not found';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Payload too large';
  }

  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} ->`, err.stack || err.message);
  }

  const body = { message, errors };
  // Only leak stack traces outside production (defensive against ERROR_HANDLING
  // findings in our own product).
  if (!env.isProd && statusCode >= 500) {
    body.stack = err.stack;
  }
  res.status(statusCode).json(body);
}

module.exports = { errorHandler, notFoundHandler };
