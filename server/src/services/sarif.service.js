'use strict';

// Build a SARIF v2.1.0 document from ForgeSec findings.
const SEVERITY_TO_LEVEL = {
  CRITICAL: 'error',
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'note',
  INFO: 'note',
};

const SEVERITY_TO_SCORE = {
  CRITICAL: '9.5',
  HIGH: '8.0',
  MEDIUM: '5.0',
  LOW: '3.0',
  INFO: '1.0',
};

function ruleIdFor(finding) {
  // Stable per-category+detector rule id.
  const detector = finding.evidence?.detector || 'forgesec';
  return `forgesec/${finding.category}/${detector}`.toLowerCase();
}

function buildSarif({ project, findings }) {
  const rulesMap = new Map();
  const results = [];

  for (const f of findings) {
    const ruleId = ruleIdFor(f);
    if (!rulesMap.has(ruleId)) {
      rulesMap.set(ruleId, {
        id: ruleId,
        name: f.category,
        shortDescription: { text: f.category.replace(/_/g, ' ') },
        fullDescription: { text: f.impact || f.description },
        helpUri: 'https://owasp.org/Top10/',
        properties: {
          tags: ['security', f.category.toLowerCase()],
          'security-severity': SEVERITY_TO_SCORE[f.severity] || '5.0',
          cwe: f.cwe || undefined,
        },
        help: { text: f.remediation || 'See finding remediation.' },
      });
    }

    results.push({
      ruleId,
      level: SEVERITY_TO_LEVEL[f.severity] || 'warning',
      message: { text: `${f.title} — ${f.description}` },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: f.affectedFilePath || 'unknown' },
            region: f.evidence?.line || f.evidence?.lineNumber
              ? { startLine: f.evidence.line || f.evidence.lineNumber }
              : undefined,
          },
        },
      ],
      partialFingerprints: { forgesecFingerprint: f.fingerprint },
      properties: {
        severity: f.severity,
        confidence: f.confidence,
        owasp: (f.owaspMapping || []).map((o) => o.id).join(','),
        remediation: f.remediation,
      },
    });
  }

  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'ForgeSec AI',
            informationUri: 'https://github.com/Chapelwaite/ForgeSec_Ai',
            version: '1.0.0',
            rules: [...rulesMap.values()],
          },
        },
        results,
        properties: { project: project.name, projectId: project.id },
      },
    ],
  };
}

module.exports = { buildSarif };
