'use strict';

const { OWASP } = require('../scanners/securityVocab');
const { lineFromIndex, snippetAround } = require('../scanners/astUtils');
const responseSensitiveFieldScanner = require('../scanners/responseSensitiveFieldScanner');
const validationScanner = require('../scanners/validationScanner');

// Generic source-pattern checks. Each returns RawFinding[].
const CODE_CHECKS = [
  {
    key: 'eval',
    re: /\beval\s*\(/g,
    title: 'Use of eval()',
    category: 'INPUT_VALIDATION',
    severity: 'HIGH',
    owasp: [OWASP.INJECTION],
    cwe: 'CWE-95',
    description: 'eval() executes arbitrary strings as code. If any part is attacker-influenced this is remote code execution.',
    remediation: 'Remove eval(); use JSON.parse, lookups, or explicit logic instead.',
  },
  {
    key: 'new-function',
    re: /\bnew\s+Function\s*\(/g,
    title: 'Use of new Function()',
    category: 'INPUT_VALIDATION',
    severity: 'HIGH',
    owasp: [OWASP.INJECTION],
    cwe: 'CWE-95',
    description: 'new Function() compiles strings into code, the same RCE risk as eval().',
    remediation: 'Avoid dynamic code generation from runtime data.',
  },
  {
    key: 'query-raw-unsafe',
    re: /\$queryRawUnsafe\s*\(|\$executeRawUnsafe\s*\(/g,
    title: 'Prisma raw query with Unsafe API',
    category: 'INPUT_VALIDATION',
    severity: 'HIGH',
    owasp: [OWASP.INJECTION],
    cwe: 'CWE-89',
    description: 'queryRawUnsafe/executeRawUnsafe interpolate strings directly into SQL, enabling SQL injection.',
    remediation: 'Use parameterised $queryRaw`...` tagged templates or the Prisma query API.',
  },
  {
    key: 'sql-concat',
    re: /(SELECT|INSERT|UPDATE|DELETE)\b[^;'"`]*['"`]\s*\+\s*\w+/gi,
    title: 'Possible string-concatenated SQL',
    category: 'INPUT_VALIDATION',
    severity: 'MEDIUM',
    owasp: [OWASP.INJECTION],
    cwe: 'CWE-89',
    description: 'SQL appears to be built by concatenating variables, a classic injection vector.',
    remediation: 'Use parameterised queries / prepared statements.',
  },
  {
    key: 'jwt-fallback',
    re: /process\.env\.JWT_SECRET\s*\|\|\s*['"][^'"]+['"]/g,
    title: 'Weak JWT secret fallback',
    category: 'AUTHENTICATION',
    severity: 'HIGH',
    owasp: [OWASP.CRYPTO, OWASP.AUTH_FAILURES],
    cwe: 'CWE-321',
    description: 'A hardcoded fallback JWT secret is used when the env var is missing. Anyone who reads the source can forge tokens.',
    remediation: 'Require JWT_SECRET to be set and fail fast if it is missing; never ship a default.',
  },
  {
    key: 'weak-hash',
    re: /createHash\(\s*['"](md5|sha1)['"]\s*\)/gi,
    title: 'Weak hashing algorithm',
    category: 'AUTHENTICATION',
    severity: 'MEDIUM',
    owasp: [OWASP.CRYPTO],
    cwe: 'CWE-327',
    description: 'MD5/SHA1 are unsuitable for password hashing and weak for integrity.',
    remediation: 'Use bcrypt/scrypt/argon2 for passwords and SHA-256+ for integrity.',
  },
  {
    key: 'error-stack',
    re: /res\.(?:status\([0-9]+\)\.)?(?:json|send)\([^)]*\b(err|error)\.stack\b/g,
    title: 'Stack trace returned in HTTP response',
    category: 'ERROR_HANDLING',
    severity: 'MEDIUM',
    owasp: [OWASP.MISCONFIG],
    cwe: 'CWE-209',
    description: 'Returning err.stack to clients leaks file paths, library versions and internal logic.',
    remediation: 'Return a generic error message; log the stack server-side only.',
  },
];

function runCodeChecks(files) {
  const findings = [];
  for (const file of files) {
    if (file.language !== 'javascript' && file.language !== 'typescript') continue;
    const c = file.content;
    for (const check of CODE_CHECKS) {
      check.re.lastIndex = 0;
      let m;
      let count = 0;
      while ((m = check.re.exec(c)) && count < 10) {
        count += 1;
        const line = lineFromIndex(c, m.index);
        findings.push({
          detector: 'sastScanner',
          title: check.title,
          description: `${check.description} (in ${file.path})`,
          category: check.category,
          severity: check.severity,
          confidence: 'MEDIUM',
          affectedFilePath: file.path,
          line,
          codeSnippet: snippetAround(c, line),
          evidence: {
            detector: 'sastScanner',
            check: check.key,
            filePath: file.path,
            line,
            match: m[0].slice(0, 120),
            safeProof: 'Static analysis only',
          },
          impact: check.description,
          remediation: check.remediation,
          owaspMapping: check.owasp,
          cwe: check.cwe,
          fingerprintParts: [check.category, check.key, file.path, String(line)],
        });
      }
    }
  }
  return findings;
}

// Multer file upload without a fileFilter / limits.
function runUploadChecks(files) {
  const findings = [];
  for (const file of files) {
    if (file.language !== 'javascript' && file.language !== 'typescript') continue;
    const c = file.content;
    if (!/multer\s*\(/.test(c)) continue;
    if (/fileFilter\s*:/.test(c) && /limits\s*:/.test(c)) continue;
    const idx = c.search(/multer\s*\(/);
    const line = lineFromIndex(c, idx);
    findings.push({
      detector: 'sastScanner',
      title: 'File upload without type/size restrictions',
      description: `${file.path} configures multer without both a fileFilter and limits. Unrestricted uploads can lead to storage abuse and malicious file handling.`,
      category: 'INPUT_VALIDATION',
      severity: 'MEDIUM',
      confidence: 'LOW',
      affectedFilePath: file.path,
      line,
      codeSnippet: snippetAround(c, line),
      evidence: { detector: 'sastScanner', check: 'upload-no-filter', filePath: file.path, line, safeProof: 'Static analysis only' },
      impact: 'Unrestricted file uploads enable DoS via large files and risky content types.',
      remediation: 'Add multer limits (fileSize) and a fileFilter that allow-lists expected MIME types/extensions.',
      owaspMapping: [OWASP.INSECURE_DESIGN],
      cwe: 'CWE-434',
      fingerprintParts: ['INPUT_VALIDATION', 'upload-no-filter', file.path],
    });
  }
  return findings;
}

// Auth routes (login/register) without a rate limiter anywhere in the project.
function runAuthRateLimitCheck(files, routes) {
  const hasRateLimiter = files.some((f) => /express-rate-limit|rateLimit\s*\(/.test(f.content));
  if (hasRateLimiter) return [];
  const authRoute = (routes || []).find((r) => /login|signin|register|signup|auth/i.test(r.path));
  if (!authRoute) return [];
  const key = `${authRoute.method} ${authRoute.path}`;
  return [
    {
      detector: 'sastScanner',
      title: 'No rate limiting detected on authentication routes',
      description: `Authentication route ${key} was found but no rate-limiting middleware (e.g. express-rate-limit) is used anywhere in the project. This enables credential-stuffing and brute-force attempts.`,
      category: 'AUTHENTICATION',
      severity: 'MEDIUM',
      confidence: 'LOW',
      affectedFilePath: authRoute.filePath,
      affectedRouteKey: key,
      line: authRoute.line,
      codeSnippet: (authRoute.handlerSource || '').slice(0, 400),
      evidence: { detector: 'sastScanner', check: 'auth-no-ratelimit', route: key, safeProof: 'Static analysis only' },
      impact: 'Unthrottled auth endpoints are vulnerable to brute-force and credential stuffing.',
      remediation: 'Add a rate limiter (e.g. express-rate-limit) to login/register routes.',
      owaspMapping: [OWASP.AUTH_FAILURES],
      cwe: 'CWE-307',
      fingerprintParts: ['AUTHENTICATION', 'auth-no-ratelimit', authRoute.filePath],
    },
  ];
}

// Run the full SAST pass over the scan context.
function run(ctx) {
  const findings = [];
  findings.push(...runCodeChecks(ctx.files));
  findings.push(...runUploadChecks(ctx.files));
  findings.push(...runAuthRateLimitCheck(ctx.files, ctx.routes));
  findings.push(...responseSensitiveFieldScanner.scan(ctx));
  findings.push(...validationScanner.scan(ctx));
  return findings;
}

module.exports = { run, CODE_CHECKS };
