'use strict';

const { SEVERITY_WEIGHT, CONFIDENCE_MULTIPLIER, riskLabel } = require('../utils/severity');

// Statuses that no longer contribute to live risk.
const RESOLVED = new Set(['FIXED', 'FALSE_POSITIVE']);
// Accepted risk still counts but is dampened.
const ACCEPTED = 'ACCEPTED_RISK';

function weightOf(finding) {
  let w = (SEVERITY_WEIGHT[finding.severity] || 0) * (CONFIDENCE_MULTIPLIER[finding.confidence] || 0.7);
  if (finding.status === ACCEPTED) w *= 0.3;
  return w;
}

// Compute project risk score (0–100), weakest category and a fix-priority list.
function score(findings) {
  const active = findings.filter((f) => !RESOLVED.has(f.status));

  const byCategory = {};
  let total = 0;
  for (const f of active) {
    const w = weightOf(f);
    total += w;
    byCategory[f.category] = (byCategory[f.category] || 0) + w;
  }

  // Normalise: scale so a couple of criticals approach 100. Cap at 100.
  const riskScore = Math.min(100, Math.round(total / 3));

  // Weakest area = category with the highest accumulated weight.
  let weakestArea = null;
  let weakestWeight = -1;
  for (const [cat, w] of Object.entries(byCategory)) {
    if (w > weakestWeight) {
      weakestWeight = w;
      weakestArea = cat;
    }
  }

  const counts = { INFO: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  for (const f of active) counts[f.severity] = (counts[f.severity] || 0) + 1;

  // Fix priority: highest-weighted findings in the weakest area first.
  const fixPriority = active
    .filter((f) => f.category === weakestArea)
    .sort((a, b) => weightOf(b) - weightOf(a))
    .slice(0, 5)
    .map((f) => ({ id: f.id, title: f.title, severity: f.severity, confidence: f.confidence }));

  return {
    riskScore,
    riskLabel: riskLabel(riskScore),
    weakestArea,
    weakestAreaReasons: buildReasons(active, weakestArea),
    categoryWeights: byCategory,
    severityCounts: counts,
    fixPriority,
    activeCount: active.length,
  };
}

function buildReasons(active, weakestArea) {
  const inArea = active.filter((f) => f.category === weakestArea);
  const highish = inArea.filter((f) => f.severity === 'HIGH' || f.severity === 'CRITICAL');
  const reasons = [];
  if (highish.length) reasons.push(`${highish.length} high/critical issue(s) in ${weakestArea}`);
  const highConf = inArea.filter((f) => f.confidence === 'HIGH');
  if (highConf.length) reasons.push(`${highConf.length} high-confidence finding(s)`);
  reasons.push(`${inArea.length} total ${weakestArea} finding(s)`);
  return reasons;
}

module.exports = { score, weightOf };
