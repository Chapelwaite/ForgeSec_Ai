'use strict';

const { OWASP } = require('./securityVocab');
const { lineFromIndex } = require('./astUtils');
const { maskSecret } = require('../utils/maskSecret');

// Patterns for secret-looking strings. We deliberately keep this conservative
// to limit false positives, and ALWAYS mask the matched value.
const PATTERNS = [
  { type: 'AWS Access Key', re: /AKIA[0-9A-Z]{16}/g, severity: 'HIGH' },
  { type: 'Private Key Block', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g, severity: 'CRITICAL' },
  { type: 'Generic API Key Assignment', re: /(?:api[_-]?key|apikey)\s*[:=]\s*['"]([A-Za-z0-9_\-]{16,})['"]/gi, severity: 'HIGH' },
  { type: 'Hardcoded Secret Assignment', re: /(?:secret|client[_-]?secret|access[_-]?token)\s*[:=]\s*['"]([A-Za-z0-9_\-]{12,})['"]/gi, severity: 'HIGH' },
  { type: 'JWT Secret Fallback', re: /process\.env\.JWT_SECRET\s*\|\|\s*['"]([^'"]+)['"]/g, severity: 'HIGH' },
  { type: 'Database URL with credentials', re: /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^:\s'"]+:[^@\s'"]+@[^\s'"]+/g, severity: 'MEDIUM' },
  { type: 'Demo/Placeholder Secret', re: /(FAKE_DEMO_SECRET_DO_NOT_USE|CHANGE_ME|changeme|password123|supersecret)/g, severity: 'MEDIUM' },
  { type: 'Slack/Generic Token', re: /xox[baprs]-[0-9A-Za-z-]{10,}/g, severity: 'HIGH' },
];

const SKIP_EXAMPLE = /\.example$/i;

// Returns { secrets: [...], findings: [...] }.
// `secrets` map to SecretFinding rows; `findings` are normalised RawFindings.
function scan(ctx) {
  const secrets = [];
  const findings = [];

  for (const file of ctx.files) {
    if (SKIP_EXAMPLE.test(file.path)) continue; // .env.example is intentional
    const c = file.content || '';
    const committedEnv = /(^|\/)\.env$/.test(file.path);

    for (const pat of PATTERNS) {
      pat.re.lastIndex = 0;
      let m;
      while ((m = pat.re.exec(c))) {
        const raw = m[1] || m[0];
        const line = lineFromIndex(c, m.index);
        const masked = maskSecret(raw);
        secrets.push({
          filePath: file.path,
          secretType: pat.type,
          maskedValue: masked,
          lineNumber: line,
          severity: pat.severity,
        });
        findings.push({
          detector: 'envSecretScanner',
          title: `${pat.type} found in source`,
          description: `A ${pat.type.toLowerCase()} was detected in ${file.path}. Secrets committed to source can be extracted by anyone with repository access.`,
          category: 'SECRETS',
          severity: pat.severity,
          confidence: 'MEDIUM',
          affectedFilePath: file.path,
          line,
          codeSnippet: `${file.path}:${line}  (value masked: ${masked})`,
          evidence: {
            detector: 'envSecretScanner',
            filePath: file.path,
            line,
            secretType: pat.type,
            maskedValue: masked,
            safeProof: 'Static analysis only — value masked, never stored in full',
          },
          impact:
            'Hardcoded secrets can be reused by attackers to impersonate the service, forge tokens, or access connected systems.',
          remediation:
            'Move the value to an environment variable, rotate the exposed secret, and add the file to .gitignore if appropriate.',
          owaspMapping: [OWASP.CRYPTO],
          cwe: 'CWE-798',
          fingerprintParts: ['SECRETS', pat.type, file.path, String(line)],
        });
      }
    }

    if (committedEnv) {
      findings.push({
        detector: 'envSecretScanner',
        title: 'Committed .env file detected',
        description: `A .env file (${file.path}) appears to be committed. Environment files frequently contain credentials and should not be tracked.`,
        category: 'SECRETS',
        severity: 'MEDIUM',
        confidence: 'HIGH',
        affectedFilePath: file.path,
        line: 1,
        codeSnippet: file.path,
        evidence: {
          detector: 'envSecretScanner',
          filePath: file.path,
          observed: 'A tracked .env file was found in the imported source',
          safeProof: 'Static analysis only',
        },
        impact: 'Committed environment files leak credentials to anyone with repo access.',
        remediation: 'Add .env to .gitignore, remove it from history, and rotate any exposed secrets.',
        owaspMapping: [OWASP.MISCONFIG],
        cwe: 'CWE-538',
        fingerprintParts: ['SECRETS', 'committed-env', file.path],
      });
    }
  }

  return { secrets, findings };
}

module.exports = { scan };
