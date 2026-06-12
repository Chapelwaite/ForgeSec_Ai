'use strict';

const { OWASP } = require('./securityVocab');
const { lineFromIndex, snippetAround } = require('./astUtils');

// Detect risky CORS configuration in Express apps.
function scan(ctx) {
  const findings = [];
  for (const file of ctx.files) {
    if (file.language !== 'javascript' && file.language !== 'typescript') continue;
    const c = file.content;
    if (!/cors\s*\(/.test(c) && !/origin\s*:/.test(c)) continue;

    // origin: '*'  OR  cors() with no options (defaults to reflect any origin)
    const wildcard = c.match(/origin\s*:\s*['"`]\*['"`]/);
    const credentialsTrue = /credentials\s*:\s*true/.test(c);
    const reflectiveOrigin = /origin\s*:\s*true/.test(c);

    if (wildcard) {
      const line = lineFromIndex(c, wildcard.index);
      findings.push(
        finding({
          file,
          line,
          snippet: snippetAround(c, line),
          title: 'CORS allows any origin (wildcard *)',
          severity: credentialsTrue ? 'HIGH' : 'MEDIUM',
          observed: "CORS is configured with origin: '*'",
          extra: { credentialsTrue },
        })
      );
    }
    if ((reflectiveOrigin || wildcard) && credentialsTrue) {
      const idx = c.indexOf('credentials');
      const line = lineFromIndex(c, idx);
      findings.push(
        finding({
          file,
          line,
          snippet: snippetAround(c, line),
          title: 'CORS reflects origin with credentials enabled',
          severity: 'HIGH',
          observed:
            'credentials: true combined with a broad/reflected origin lets any site make authenticated cross-origin requests',
          extra: { credentialsTrue: true },
        })
      );
    }
  }
  return findings;
}

function finding({ file, line, snippet, title, severity, observed, extra }) {
  return {
    detector: 'corsConfigScanner',
    title,
    description: `${title}. ${observed}.`,
    category: 'CONFIGURATION',
    severity,
    confidence: 'MEDIUM',
    affectedFilePath: file.path,
    line,
    codeSnippet: snippet,
    evidence: { detector: 'corsConfigScanner', filePath: file.path, line, observed, safeProof: 'Static analysis only', ...extra },
    impact:
      'Overly permissive CORS can allow malicious websites to read authenticated responses from this API on behalf of a logged-in user.',
    remediation:
      "Set an explicit allow-list of trusted origins (e.g. origin: ['https://app.example.com']) and only enable credentials for those origins.",
    owaspMapping: [OWASP.MISCONFIG],
    cwe: 'CWE-942',
    fingerprintParts: ['CONFIGURATION', title, file.path],
  };
}

module.exports = { scan };
