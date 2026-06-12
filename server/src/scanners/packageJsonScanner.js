'use strict';

const { OWASP } = require('./securityVocab');

// A tiny local heuristic list — NOT a CVE database. Names that are commonly
// typosquatted or known to be risky/abandoned. Extend as needed.
const RISKY_PACKAGE_NAMES = new Set([
  'event-stream',
  'flatmap-stream',
  'cross-env.js',
  'crossenv',
  'mongose',
  'expresss',
  'noblox.js-proxy',
  'discord.js-user',
]);

const SUSPICIOUS_SCRIPT_RE = /(curl|wget|bash\s+-c|powershell|node\s+-e|rimraf\s+\/|child_process|eval\()/i;
const INSTALL_HOOKS = ['preinstall', 'install', 'postinstall'];

// ctx: { files, packageJson: { path, parsed }, lockfiles: [paths] }
function scan(ctx) {
  const issues = [];
  const findings = [];

  const pkgFile = ctx.files.find((f) => /(^|\/)package\.json$/.test(f.path) && !f.path.includes('node_modules'));
  if (!pkgFile) return { issues, findings };

  let pkg;
  try {
    pkg = JSON.parse(pkgFile.content);
  } catch {
    return { issues, findings };
  }

  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };

  // Missing lockfile
  const hasLock = ctx.files.some((f) =>
    /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(f.path)
  );
  if (!hasLock && Object.keys(deps).length > 0) {
    issues.push({
      packageName: '(project)',
      installedVersion: null,
      issueType: 'MISSING_LOCKFILE',
      severity: 'LOW',
      description: 'No lockfile (package-lock.json / yarn.lock / pnpm-lock.yaml) was found.',
      remediation: 'Commit a lockfile so dependency versions are reproducible and auditable.',
      evidence: { detector: 'packageJsonScanner', filePath: pkgFile.path },
    });
    findings.push(
      depFinding({
        title: 'Missing dependency lockfile',
        severity: 'LOW',
        file: pkgFile.path,
        description: 'No lockfile found; dependency versions are not pinned, which weakens supply-chain integrity.',
        remediation: 'Generate and commit a lockfile (npm install creates package-lock.json).',
        owasp: OWASP.INTEGRITY,
        cwe: 'CWE-1104',
        key: 'missing-lockfile',
      })
    );
  }

  // Suspicious install scripts
  for (const hook of INSTALL_HOOKS) {
    const script = pkg.scripts?.[hook];
    if (script && SUSPICIOUS_SCRIPT_RE.test(script)) {
      issues.push({
        packageName: pkg.name || '(project)',
        installedVersion: pkg.version || null,
        issueType: 'SUSPICIOUS_SCRIPT',
        severity: 'HIGH',
        description: `The "${hook}" script runs a potentially dangerous command: ${script}`,
        remediation: 'Review and remove untrusted install-time scripts; they execute automatically on npm install.',
        evidence: { detector: 'packageJsonScanner', filePath: pkgFile.path, hook, script },
      });
      findings.push(
        depFinding({
          title: `Suspicious ${hook} script in package.json`,
          severity: 'HIGH',
          file: pkgFile.path,
          description: `The ${hook} lifecycle script executes "${script}", which can run arbitrary code during installation.`,
          remediation: 'Remove or vet install-time scripts; prefer explicit build steps.',
          owasp: OWASP.INTEGRITY,
          cwe: 'CWE-829',
          key: `suspicious-script-${hook}`,
        })
      );
    }
  }

  // Risky / typosquatted package names
  for (const name of Object.keys(deps)) {
    if (RISKY_PACKAGE_NAMES.has(name)) {
      issues.push({
        packageName: name,
        installedVersion: deps[name],
        issueType: 'RISKY_PACKAGE',
        severity: 'MEDIUM',
        description: `Dependency "${name}" matches a locally maintained list of risky/typosquatted package names.`,
        remediation: `Confirm "${name}" is the package you intended to install and remove it if not.`,
        evidence: { detector: 'packageJsonScanner', filePath: pkgFile.path, name, version: deps[name] },
      });
      findings.push(
        depFinding({
          title: `Risky dependency: ${name}`,
          severity: 'MEDIUM',
          file: pkgFile.path,
          description: `"${name}" is flagged by ForgeSec's local risky-package heuristic list.`,
          remediation: `Verify "${name}" is legitimate and intended.`,
          owasp: OWASP.VULN_COMPONENTS,
          cwe: 'CWE-1357',
          key: `risky-package-${name}`,
        })
      );
    }
    // Wildcard / unpinned versions
    if (typeof deps[name] === 'string' && (deps[name] === '*' || deps[name] === 'latest')) {
      issues.push({
        packageName: name,
        installedVersion: deps[name],
        issueType: 'OUTDATED',
        severity: 'LOW',
        description: `Dependency "${name}" uses an unpinned version range ("${deps[name]}").`,
        remediation: 'Pin dependencies to explicit versions for reproducible, auditable builds.',
        evidence: { detector: 'packageJsonScanner', filePath: pkgFile.path, name, version: deps[name] },
      });
    }
  }

  return { issues, findings };
}

function depFinding({ title, severity, file, description, remediation, owasp, cwe, key }) {
  return {
    detector: 'packageJsonScanner',
    title,
    description,
    category: 'DEPENDENCIES',
    severity,
    confidence: 'MEDIUM',
    affectedFilePath: file,
    line: 1,
    codeSnippet: file,
    evidence: { detector: 'packageJsonScanner', filePath: file, safeProof: 'Static analysis only' },
    impact: 'Insecure or unverified dependencies are a common supply-chain attack vector.',
    remediation,
    owaspMapping: [owasp],
    cwe,
    fingerprintParts: ['DEPENDENCIES', key, file],
  };
}

module.exports = { scan, RISKY_PACKAGE_NAMES };
