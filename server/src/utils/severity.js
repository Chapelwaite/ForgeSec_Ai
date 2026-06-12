'use strict';

// Severity weights and confidence multipliers used by the risk scoring engine.
const SEVERITY_WEIGHT = {
  CRITICAL: 100,
  HIGH: 70,
  MEDIUM: 40,
  LOW: 15,
  INFO: 5,
};

const SEVERITY_ORDER = ['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const CONFIDENCE_MULTIPLIER = {
  HIGH: 1,
  MEDIUM: 0.7,
  LOW: 0.4,
};

function severityRank(severity) {
  return SEVERITY_ORDER.indexOf(severity);
}

function riskLabel(score) {
  if (score <= 20) return 'Low';
  if (score <= 50) return 'Moderate';
  if (score <= 75) return 'High';
  return 'Critical';
}

module.exports = {
  SEVERITY_WEIGHT,
  SEVERITY_ORDER,
  CONFIDENCE_MULTIPLIER,
  severityRank,
  riskLabel,
};
