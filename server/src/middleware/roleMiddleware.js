'use strict';

const ApiError = require('../utils/ApiError');

// Role hierarchy (higher index => more privilege). Used so a check for
// ENGINEER passes for ADMIN and OWNER as well, unless an exact set is given.
const ROLE_RANK = { VIEWER: 0, ENGINEER: 1, ADMIN: 2, OWNER: 3 };

// requireRole('ENGINEER') -> ENGINEER and above.
// requireRole(['OWNER','ADMIN']) -> exact set membership.
function requireRole(roles) {
  const exactSet = Array.isArray(roles) ? new Set(roles) : null;
  const minRole = Array.isArray(roles) ? null : roles;

  return function roleGuard(req, res, next) {
    if (!req.membership) return next(ApiError.forbidden('Workspace context required'));
    const role = req.membership.role;

    if (exactSet) {
      if (!exactSet.has(role)) {
        return next(ApiError.forbidden(`Requires role: ${[...exactSet].join(' or ')}`));
      }
    } else if (ROLE_RANK[role] < ROLE_RANK[minRole]) {
      return next(ApiError.forbidden(`Requires at least ${minRole} role`));
    }
    return next();
  };
}

module.exports = { requireRole, ROLE_RANK };
