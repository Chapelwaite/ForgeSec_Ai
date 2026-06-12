'use strict';

const { OWASP } = require('./securityVocab');

// Turn route risk flags into normalised access-control findings. Operates on the
// route records produced by jsExpressRouteScanner / routeMapper.
const FLAG_RULES = {
  MUTATION_WITHOUT_AUTH_EVIDENCE: {
    category: 'ACCESS_CONTROL',
    severity: 'HIGH',
    title: (k) => `Unauthenticated mutation route: ${k}`,
    description: (k) =>
      `Route ${k} changes state but no authentication middleware or req.user usage was detected. Anonymous callers may be able to invoke it.`,
    impact: 'Unauthenticated state changes can let anyone create, modify or delete data.',
    remediation: 'Require authentication middleware (e.g. requireAuth) on this route.',
    owasp: [OWASP.ACCESS_CONTROL, OWASP.AUTH_FAILURES],
    cwe: 'CWE-306',
  },
  ADMIN_ROUTE_WITHOUT_ROLE_EVIDENCE: {
    category: 'ACCESS_CONTROL',
    severity: 'HIGH',
    title: (k) => `Admin-like route missing role check: ${k}`,
    description: (k) =>
      `Route ${k} looks administrative (path/segment match) but no role/authorization middleware was detected.`,
    impact: 'Without a role check, any authenticated user may reach admin-only functionality.',
    remediation: "Add a role guard (e.g. requireRole('ADMIN')) to administrative routes.",
    owasp: [OWASP.ACCESS_CONTROL],
    cwe: 'CWE-285',
  },
  MISSING_OWNERSHIP_CHECK: {
    category: 'ACCESS_CONTROL',
    severity: 'HIGH',
    title: (k) => `Possible IDOR — missing ownership check: ${k}`,
    description: (k) =>
      `Route ${k} takes an :id parameter but the handler shows no ownership/tenant scoping (e.g. filtering by req.user.id). A user may be able to access another user's object by changing the id.`,
    impact: 'Broken object-level authorization (IDOR) lets users read/modify records they do not own.',
    remediation:
      'Scope the lookup to the current user/tenant: findFirst({ where: { id, userId: req.user.id } }).',
    owasp: [OWASP.ACCESS_CONTROL],
    cwe: 'CWE-639',
  },
  USES_CLIENT_SUPPLIED_USERID: {
    category: 'BUSINESS_LOGIC',
    severity: 'HIGH',
    title: (k) => `Client-supplied owner id trusted: ${k}`,
    description: (k) =>
      `Route ${k} reads an owner identifier (userId/ownerId/...) from the request body/query/params. Trusting client-supplied ownership lets a user assign records to, or act on behalf of, someone else.`,
    impact: 'Privilege escalation / record takeover via overridden ownership fields.',
    remediation: 'Derive ownership from req.user.id on the server; never trust req.body.userId.',
    owasp: [OWASP.ACCESS_CONTROL, OWASP.INSECURE_DESIGN],
    cwe: 'CWE-639',
  },
};

function scan(ctx) {
  const findings = [];
  for (const route of ctx.routes || []) {
    const key = `${route.method} ${route.path}`;
    for (const flag of route.riskFlags || []) {
      const rule = FLAG_RULES[flag];
      if (!rule) continue;
      findings.push({
        detector: 'authzHeuristicScanner',
        title: rule.title(key),
        description: rule.description(key),
        category: rule.category,
        severity: rule.severity,
        confidence: 'MEDIUM',
        affectedFilePath: route.filePath,
        affectedRouteKey: key,
        line: route.line,
        codeSnippet: (route.handlerSource || '').slice(0, 600),
        evidence: {
          detector: 'authzHeuristicScanner',
          route: key,
          filePath: route.filePath,
          riskFlag: flag,
          authEvidence: route.authEvidence,
          roleEvidence: route.roleEvidence,
          ownershipEvidence: route.ownershipEvidence,
          safeProof: 'Static analysis only',
        },
        impact: rule.impact,
        remediation: rule.remediation,
        owaspMapping: rule.owasp,
        cwe: rule.cwe,
        fingerprintParts: [rule.category, flag, route.filePath, key],
      });
    }
  }
  return findings;
}

module.exports = { scan, FLAG_RULES };
