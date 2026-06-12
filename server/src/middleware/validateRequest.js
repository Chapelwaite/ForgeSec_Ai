'use strict';

const ApiError = require('../utils/ApiError');

// Validate req[part] against a Zod schema. On success the parsed (and coerced)
// value replaces the original. On failure -> 400 with field-level errors.
function validate(schema, part = 'body') {
  return function validator(req, res, next) {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || part,
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', errors));
    }
    // Express 5 makes req.query a getter; assign to a side channel instead.
    if (part === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[part] = result.data;
    }
    return next();
  };
}

module.exports = { validate };
