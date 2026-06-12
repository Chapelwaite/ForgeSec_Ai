'use strict';

const axios = require('axios');
const { buildTrace } = require('./runtimeAgentInjector');

// Safe dynamic checks: low-volume GETs against discovered routes to confirm
// status codes, capture runtime traces, and flag unauthenticated access to
// sensitive routes. NO destructive methods, NO brute force, NO fuzzing.
async function run({ baseUrl, routes, maxRequests = 40 }) {
  const findings = [];
  const traces = [];
  const client = axios.create({ baseURL: baseUrl, timeout: 4000, validateStatus: () => true });

  // Only probe GET routes; substitute :params with a benign placeholder.
  const probeable = (routes || [])
    .filter((r) => r.method === 'GET')
    .slice(0, maxRequests);

  for (const route of probeable) {
    const probePath = route.path.replace(/:(\w+)/g, 'inv_a');
    let res = null;
    const startedAt = Date.now();
    try {
      // eslint-disable-next-line no-await-in-loop
      res = await client.get(probePath);
    } catch (err) {
      traces.push(buildTrace({ method: 'GET', path: route.path, response: null, error: err.message }));
      continue;
    }
    const durationMs = Date.now() - startedAt;
    const trace = buildTrace({
      method: 'GET',
      path: route.path,
      response: res,
      authDetected: res.status !== 401,
      durationMs,
    });
    traces.push(trace);

    // Unauthenticated 200 on a route that statically looked auth-required.
    const looksProtected = (route.riskFlags || []).includes('SENSITIVE_ROUTE') || /:\w+/.test(route.path);
    if (res.status === 200 && looksProtected && trace.sensitiveKeys.length) {
      findings.push({
        detector: 'safeDastRunner',
        title: `Unauthenticated access returns sensitive keys: GET ${route.path}`,
        description: `An anonymous GET to ${route.path} returned 200 with sensitive key(s) ${trace.sensitiveKeys.join(', ')}.`,
        category: 'API_SECURITY',
        severity: 'HIGH',
        confidence: 'MEDIUM',
        affectedFilePath: route.filePath,
        affectedRouteKey: `GET ${route.path}`,
        line: route.line,
        codeSnippet: null,
        evidence: {
          detector: 'safeDastRunner',
          route: `GET ${route.path}`,
          status: res.status,
          sensitiveKeys: trace.sensitiveKeys,
          safeProof: 'Local sample target only',
        },
        impact: 'Sensitive data returned without authentication.',
        remediation: 'Require authentication and strip sensitive fields from responses.',
        owaspMapping: [{ id: 'A01:2021', name: 'Broken Access Control' }],
        cwe: 'CWE-200',
        fingerprintParts: ['API_SECURITY', 'dast-unauth-sensitive', route.filePath, `GET ${route.path}`],
      });
    }
  }

  return { findings, traces };
}

module.exports = { run };
