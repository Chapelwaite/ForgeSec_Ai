'use strict';

const { OWASP, MUTATION_METHODS } = require('./securityVocab');

// Flag mutation routes (POST/PUT/PATCH) whose handlers show no sign of input
// validation (zod/joi/express-validator/schema.parse). Heuristic, MEDIUM conf.
function scan(ctx) {
  const findings = [];
  const VALIDATION_HINTS = ['zod', '.parse(', 'safeParse', 'joi', 'validationResult', 'check(', 'body(', 'validate(', 'schema'];

  for (const route of ctx.routes || []) {
    if (!MUTATION_METHODS.has(route.method)) continue;
    const src = route.handlerSource || '';
    const mw = (route.middleware || []).join(' ').toLowerCase();
    const hasValidation =
      VALIDATION_HINTS.some((h) => src.toLowerCase().includes(h.toLowerCase())) ||
      /validate|schema|zod|joi/.test(mw);
    if (hasValidation) continue;
    // Only flag handlers that actually read input.
    if (!/req\.(body|query|params)/.test(src)) continue;

    const key = `${route.method} ${route.path}`;
    findings.push({
      detector: 'validationScanner',
      title: `Missing input validation on ${key}`,
      description: `The handler for ${key} reads request input (req.body/query/params) but shows no validation schema. Unvalidated input can cause mass-assignment, type confusion and downstream injection.`,
      category: 'INPUT_VALIDATION',
      severity: 'MEDIUM',
      confidence: 'MEDIUM',
      affectedFilePath: route.filePath,
      affectedRouteKey: key,
      line: route.line,
      codeSnippet: (route.handlerSource || '').slice(0, 600),
      evidence: {
        detector: 'validationScanner',
        route: key,
        filePath: route.filePath,
        observed: 'Mutation handler reads request input with no detected validation schema',
        safeProof: 'Static analysis only',
      },
      impact:
        'Without validation, clients can submit unexpected fields/types — enabling mass assignment and injection.',
      remediation:
        'Validate the request body with a schema (Zod/Joi/express-validator) and reject unknown fields before using the input.',
      owaspMapping: [OWASP.INSECURE_DESIGN, OWASP.INJECTION],
      cwe: 'CWE-20',
      fingerprintParts: ['INPUT_VALIDATION', 'missing-validation', route.filePath, key],
    });
  }
  return findings;
}

module.exports = { scan };
