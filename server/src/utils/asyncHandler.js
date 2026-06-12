'use strict';

// Wraps an async express handler so rejected promises flow into next() and are
// caught by the global error handler instead of crashing the process.
module.exports = function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
