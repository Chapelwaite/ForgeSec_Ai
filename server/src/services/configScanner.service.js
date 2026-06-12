'use strict';

const { OWASP } = require('../scanners/securityVocab');
const { lineFromIndex, snippetAround } = require('../scanners/astUtils');
const corsConfigScanner = require('../scanners/corsConfigScanner');
const securityHeaderScanner = require('../scanners/securityHeaderScanner');

// Additional configuration-level checks beyond CORS/headers.
function runConfigChecks(files) {
  const findings = [];
  for (const file of files) {
    if (file.language !== 'javascript' && file.language !== 'typescript') continue;
    const c = file.content;

    // Insecure cookie config (no httpOnly / secure)
    if (/res\.cookie\s*\(/.test(c) || /cookie\s*:/.test(c)) {
      const setsCookie = /res\.cookie\s*\(/.test(c);
      const httpOnly = /httpOnly\s*:\s*true/.test(c);
      const secure = /secure\s*:\s*true/.test(c);
      if (setsCookie && (!httpOnly || !secure)) {
        const idx = c.search(/res\.cookie\s*\(/);
        const line = lineFromIndex(c, idx);
        findings.push({
          detector: 'configScanner',
          title: 'Cookie set without httpOnly/secure flags',
          description: `${file.path} sets a cookie without ${[!httpOnly && 'httpOnly', !secure && 'secure'].filter(Boolean).join(' and ')}. Such cookies are exposed to JavaScript and/or sent over plain HTTP.`,
          category: 'SESSION_MANAGEMENT',
          severity: 'MEDIUM',
          confidence: 'MEDIUM',
          affectedFilePath: file.path,
          line,
          codeSnippet: snippetAround(c, line),
          evidence: { detector: 'configScanner', filePath: file.path, line, httpOnly, secure, safeProof: 'Static analysis only' },
          impact: 'Session cookies readable by JS are stealable via XSS; non-secure cookies leak over HTTP.',
          remediation: 'Set cookies with { httpOnly: true, secure: true, sameSite: "lax" }.',
          owaspMapping: [OWASP.MISCONFIG],
          cwe: 'CWE-1004',
          fingerprintParts: ['SESSION_MANAGEMENT', 'cookie-flags', file.path],
        });
      }
    }

    // Debug / verbose mode enabled
    if (/(NODE_ENV\s*[!=]==?\s*['"]development['"]).*debug|debug\s*:\s*true|app\.set\(\s*['"]env['"]\s*,\s*['"]development['"]/.test(c)) {
      const idx = c.search(/debug\s*:\s*true/);
      if (idx >= 0) {
        const line = lineFromIndex(c, idx);
        findings.push({
          detector: 'configScanner',
          title: 'Debug mode appears enabled',
          description: `${file.path} appears to enable debug mode, which can expose verbose errors and internals in production.`,
          category: 'CONFIGURATION',
          severity: 'LOW',
          confidence: 'LOW',
          affectedFilePath: file.path,
          line,
          codeSnippet: snippetAround(c, line),
          evidence: { detector: 'configScanner', filePath: file.path, line, safeProof: 'Static analysis only' },
          impact: 'Debug output can leak stack traces and configuration to attackers.',
          remediation: 'Disable debug mode in production builds.',
          owaspMapping: [OWASP.MISCONFIG],
          cwe: 'CWE-489',
          fingerprintParts: ['CONFIGURATION', 'debug-mode', file.path],
        });
      }
    }

    // JWT signed without an explicit expiration
    if (/jwt\.sign\s*\(/.test(c) && !/expiresIn/.test(c)) {
      const idx = c.search(/jwt\.sign\s*\(/);
      const line = lineFromIndex(c, idx);
      findings.push({
        detector: 'configScanner',
        title: 'JWT signed without expiration',
        description: `${file.path} signs a JWT without an expiresIn option. Tokens that never expire cannot be revoked by time.`,
        category: 'AUTHENTICATION',
        severity: 'MEDIUM',
        confidence: 'MEDIUM',
        affectedFilePath: file.path,
        line,
        codeSnippet: snippetAround(c, line),
        evidence: { detector: 'configScanner', filePath: file.path, line, safeProof: 'Static analysis only' },
        impact: 'Non-expiring tokens remain valid forever if leaked.',
        remediation: 'Set a reasonable expiresIn (e.g. "1h"/"7d") and implement refresh where needed.',
        owaspMapping: [OWASP.AUTH_FAILURES],
        cwe: 'CWE-613',
        fingerprintParts: ['AUTHENTICATION', 'jwt-no-expiry', file.path],
      });
    }
  }
  return findings;
}

function run(ctx) {
  const findings = [];
  findings.push(...corsConfigScanner.scan(ctx));
  findings.push(...securityHeaderScanner.scan(ctx));
  findings.push(...runConfigChecks(ctx.files));
  return findings;
}

module.exports = { run };
