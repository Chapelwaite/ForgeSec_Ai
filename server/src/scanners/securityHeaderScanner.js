'use strict';

const { OWASP } = require('./securityVocab');
const { lineFromIndex, snippetAround } = require('./astUtils');

// Look for the Express app entry and flag missing helmet / security headers,
// plus a few common misconfigurations.
function scan(ctx) {
  const findings = [];

  // Identify likely app-bootstrap files (those that call express() and listen).
  const appFiles = ctx.files.filter(
    (f) =>
      (f.language === 'javascript' || f.language === 'typescript') &&
      /express\s*\(\s*\)/.test(f.content) &&
      /\.(use|listen|get|post)\s*\(/.test(f.content)
  );

  for (const file of appFiles) {
    const c = file.content;
    const usesHelmet = /helmet\s*\(/.test(c) || /require\(['"]helmet['"]\)/.test(c) || /from ['"]helmet['"]/.test(c);
    if (!usesHelmet) {
      const idx = c.search(/express\s*\(\s*\)/);
      const line = lineFromIndex(c, idx);
      findings.push({
        detector: 'securityHeaderScanner',
        title: 'Express app does not use Helmet security headers',
        description:
          'No helmet() middleware was detected on the Express application. Helmet sets a baseline of protective HTTP response headers (CSP, HSTS, X-Content-Type-Options, etc.).',
        category: 'CONFIGURATION',
        severity: 'MEDIUM',
        confidence: 'MEDIUM',
        affectedFilePath: file.path,
        line,
        codeSnippet: snippetAround(c, line),
        evidence: {
          detector: 'securityHeaderScanner',
          filePath: file.path,
          observed: 'helmet() not found in the app bootstrap file',
          safeProof: 'Static analysis only',
        },
        impact:
          'Missing security headers leave the application more exposed to clickjacking, MIME sniffing and protocol downgrade attacks.',
        remediation: "Install helmet and add `app.use(helmet())` early in the middleware chain.",
        owaspMapping: [OWASP.MISCONFIG],
        cwe: 'CWE-693',
        fingerprintParts: ['CONFIGURATION', 'missing-helmet', file.path],
      });
    }

    // x-powered-by left enabled (Express default) leaks the framework.
    if (!/disable\(['"]x-powered-by['"]\)/.test(c) && !usesHelmet) {
      const line = lineFromIndex(c, c.search(/express\s*\(\s*\)/));
      findings.push({
        detector: 'securityHeaderScanner',
        title: 'X-Powered-By header is not disabled',
        description:
          'The Express X-Powered-By header advertises the server framework and version family to attackers.',
        category: 'CONFIGURATION',
        severity: 'LOW',
        confidence: 'MEDIUM',
        affectedFilePath: file.path,
        line,
        codeSnippet: snippetAround(c, line),
        evidence: {
          detector: 'securityHeaderScanner',
          filePath: file.path,
          observed: "app.disable('x-powered-by') not found and helmet not in use",
          safeProof: 'Static analysis only',
        },
        impact: 'Framework fingerprinting helps attackers target known framework weaknesses.',
        remediation: "Call app.disable('x-powered-by') or use helmet() which removes it.",
        owaspMapping: [OWASP.MISCONFIG],
        cwe: 'CWE-200',
        fingerprintParts: ['CONFIGURATION', 'x-powered-by', file.path],
      });
    }
  }

  return findings;
}

module.exports = { scan };
