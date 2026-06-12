'use strict';

const { OWASP, SENSITIVE_FIELDS } = require('./securityVocab');
const { lineFromIndex, snippetAround } = require('./astUtils');

// Detect routes/handlers that appear to return sensitive model fields
// (passwordHash, tokens, secrets) to the client.
function scan(ctx) {
  const findings = [];
  const seen = new Set();

  // 1) Route-level: handlers flagged as returning sensitive fields.
  for (const route of ctx.routes || []) {
    if (!route.returnsSensitive) continue;
    const matched = SENSITIVE_FIELDS.filter((f) =>
      new RegExp(`\\b${f}\\b`, 'i').test(route.handlerSource || '')
    );
    if (!matched.length) continue;
    const key = `${route.method} ${route.path}`;
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push({
      detector: 'responseSensitiveFieldScanner',
      title: `Route ${key} may expose sensitive fields`,
      description: `The handler for ${key} references sensitive field(s) ${matched.join(
        ', '
      )} and does not appear to strip them before responding. Returning these fields leaks credentials/tokens to API clients.`,
      category: 'DATA_EXPOSURE',
      severity: matched.some((f) => /password/i.test(f)) ? 'HIGH' : 'MEDIUM',
      confidence: 'MEDIUM',
      affectedFilePath: route.filePath,
      affectedRouteKey: key,
      line: route.line,
      codeSnippet: (route.handlerSource || '').slice(0, 600),
      evidence: {
        detector: 'responseSensitiveFieldScanner',
        route: key,
        filePath: route.filePath,
        sensitiveKeys: matched,
        observed: 'Handler references sensitive fields without an explicit select/omit that removes them',
        safeProof: 'Static analysis only',
      },
      impact:
        'Exposing password hashes or tokens enables offline cracking and account takeover.',
      remediation:
        'Select only the fields the client needs (Prisma `select`) or explicitly delete sensitive keys before res.json(). Never return passwordHash/tokens.',
      owaspMapping: [OWASP.CRYPTO, OWASP.ACCESS_CONTROL],
      cwe: 'CWE-200',
      fingerprintParts: ['DATA_EXPOSURE', 'sensitive-response', route.filePath, key],
    });
  }

  // 2) File-level: findUnique/findMany on a user-like model passed straight to res.json.
  for (const file of ctx.files) {
    if (file.language !== 'javascript' && file.language !== 'typescript') continue;
    const c = file.content;
    // crude: a res.json/res.send referencing a variable that was assigned from a user query
    const re = /res\.(?:json|send)\(\s*(\w+)\s*\)/g;
    let m;
    while ((m = re.exec(c))) {
      const varName = m[1];
      const assigned = new RegExp(
        `${varName}\\s*=\\s*await\\s+\\w+\\.(?:user|users)\\.(?:findUnique|findFirst|findMany)`,
        'i'
      );
      if (assigned.test(c) && !/select\s*:/.test(c.slice(Math.max(0, m.index - 400), m.index))) {
        const line = lineFromIndex(c, m.index);
        const key = `file:${file.path}:${line}`;
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          detector: 'responseSensitiveFieldScanner',
          title: 'User record returned without field selection',
          description: `${file.path} returns a user record fetched without an explicit field selection, which likely includes passwordHash and other sensitive columns.`,
          category: 'DATA_EXPOSURE',
          severity: 'HIGH',
          confidence: 'MEDIUM',
          affectedFilePath: file.path,
          line,
          codeSnippet: snippetAround(c, line, 3),
          evidence: {
            detector: 'responseSensitiveFieldScanner',
            filePath: file.path,
            line,
            observed: `res.json(${varName}) where ${varName} came from a user query without select`,
            safeProof: 'Static analysis only',
          },
          impact: 'Full user objects typically include passwordHash and tokens.',
          remediation: 'Add an explicit Prisma `select` listing only non-sensitive fields.',
          owaspMapping: [OWASP.CRYPTO],
          cwe: 'CWE-200',
          fingerprintParts: ['DATA_EXPOSURE', 'user-no-select', file.path, String(line)],
        });
      }
    }
  }

  return findings;
}

module.exports = { scan };
