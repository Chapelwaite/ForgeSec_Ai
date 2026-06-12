'use strict';

// Shared detection vocabulary used across the route/model/authz scanners.
// Centralised so heuristics stay consistent and are easy to extend.

const AUTH_MIDDLEWARE = [
  'requireAuth',
  'authMiddleware',
  'protect',
  'authenticate',
  'authenticateToken',
  'verifyToken',
  'isAuthenticated',
  'ensureAuth',
  'jwtAuth',
  'auth',
];

const ROLE_MIDDLEWARE = [
  'requireRole',
  'requireAnyRole',
  'adminOnly',
  'isAdmin',
  'checkRole',
  'hasRole',
  'authorize',
  'restrictTo',
];

// Hints that an ownership/tenant scope is applied inside a handler.
const OWNERSHIP_HINTS = [
  'req.user.id',
  'req.user.userId',
  'userId:',
  'ownerId:',
  'workspaceId:',
  'tenantId:',
  'accountId:',
  'organizationId:',
  'where: { userId',
  'where:{userId',
];

// Field names that should never be returned to clients.
const SENSITIVE_FIELDS = [
  'password',
  'passwordHash',
  'hashedPassword',
  'token',
  'refreshToken',
  'resetToken',
  'apiKey',
  'apikey',
  'secret',
  'privateKey',
  'twoFactorSecret',
  'totpSecret',
  'sessionToken',
];

// Field names that indicate per-record ownership.
const OWNERSHIP_FIELDS = [
  'userId',
  'ownerId',
  'accountId',
  'workspaceId',
  'tenantId',
  'organizationId',
  'createdById',
  'authorId',
];

// Paths that look administrative / privileged.
const ADMIN_PATH_RE = /(\/admin|\/internal|\/superuser|\/manage|\/users\b)/i;

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// OWASP Top 10 (2021) helpers.
const OWASP = {
  ACCESS_CONTROL: { id: 'A01:2021', name: 'Broken Access Control' },
  CRYPTO: { id: 'A02:2021', name: 'Cryptographic Failures' },
  INJECTION: { id: 'A03:2021', name: 'Injection' },
  INSECURE_DESIGN: { id: 'A04:2021', name: 'Insecure Design' },
  MISCONFIG: { id: 'A05:2021', name: 'Security Misconfiguration' },
  VULN_COMPONENTS: { id: 'A06:2021', name: 'Vulnerable and Outdated Components' },
  AUTH_FAILURES: { id: 'A07:2021', name: 'Identification and Authentication Failures' },
  INTEGRITY: { id: 'A08:2021', name: 'Software and Data Integrity Failures' },
  LOGGING: { id: 'A09:2021', name: 'Security Logging and Monitoring Failures' },
  SSRF: { id: 'A10:2021', name: 'Server-Side Request Forgery' },
};

function includesAny(haystack, needles) {
  const lower = String(haystack || '').toLowerCase();
  return needles.some((n) => lower.includes(String(n).toLowerCase()));
}

module.exports = {
  AUTH_MIDDLEWARE,
  ROLE_MIDDLEWARE,
  OWNERSHIP_HINTS,
  SENSITIVE_FIELDS,
  OWNERSHIP_FIELDS,
  ADMIN_PATH_RE,
  MUTATION_METHODS,
  OWASP,
  includesAny,
};
