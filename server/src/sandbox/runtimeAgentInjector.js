'use strict';

const { SENSITIVE_FIELDS } = require('../scanners/securityVocab');

// IAST-lite: instead of injecting bytecode, we observe responses from the safe
// dynamic probes and derive runtime traces. We capture only response KEY names
// (never values) plus status/auth metadata — never passwords, tokens or bodies.
function collectKeys(obj, depth = 0, acc = new Set()) {
  if (!obj || typeof obj !== 'object' || depth > 3) return acc;
  if (Array.isArray(obj)) {
    for (const item of obj.slice(0, 5)) collectKeys(item, depth + 1, acc);
    return acc;
  }
  for (const key of Object.keys(obj)) {
    acc.add(key);
    collectKeys(obj[key], depth + 1, acc);
  }
  return acc;
}

// Build a RuntimeTrace-shaped record from an HTTP response. Safe-by-design:
// values are discarded, only key names are kept.
function buildTrace({ method, path, response, authDetected = false, roleDetected = null, durationMs = null, error = null }) {
  const keys = response && response.data ? [...collectKeys(response.data)] : [];
  const sensitiveKeys = keys.filter((k) =>
    SENSITIVE_FIELDS.some((s) => k.toLowerCase() === s.toLowerCase())
  );
  return {
    method,
    path,
    statusCode: response ? response.status : null,
    authDetected,
    roleDetected,
    responseKeys: keys,
    sensitiveKeys,
    durationMs,
    errorMessage: error || null,
  };
}

module.exports = { buildTrace, collectKeys };
