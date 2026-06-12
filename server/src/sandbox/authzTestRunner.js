'use strict';

const axios = require('axios');
const { OWASP } = require('../scanners/securityVocab');
const { buildTrace } = require('./runtimeAgentInjector');

// Demo identities seeded by the sample target (fixed ids/emails).
const USERS = {
  admin: { email: 'admin@demo.local', password: 'password123' },
  userA: { email: 'user_a@demo.local', password: 'password123' },
  userB: { email: 'user_b@demo.local', password: 'password123' },
};

// Resources with fixed ids seeded by the sample target.
const RES = { invoiceA: 'inv_a', invoiceB: 'inv_b', userAId: 'user_a' };

async function api(baseUrl) {
  return axios.create({ baseURL: baseUrl, timeout: 4000, validateStatus: () => true });
}

async function login(client, creds) {
  const res = await client.post('/api/auth/login', creds);
  return res.status === 200 ? res.data.token : null;
}

function auth(token) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

// Run the safe, low-volume authorization checks against the running sample
// target. Returns { findings, traces }. STRICTLY local sample-target only.
async function run({ baseUrl, project }) {
  const findings = [];
  const traces = [];
  const client = await api(baseUrl);

  const tokenAdmin = await login(client, USERS.admin);
  const tokenA = await login(client, USERS.userA);
  const tokenB = await login(client, USERS.userB);
  if (!tokenA || !tokenB) {
    return { findings, traces, skipped: 'Could not log in demo users' };
  }

  // --- Test 1: IDOR on invoice ownership ---
  const aOwn = await client.get(`/api/invoices/${RES.invoiceA}`, auth(tokenA));
  traces.push(buildTrace({ method: 'GET', path: `/api/invoices/${RES.invoiceA}`, response: aOwn, authDetected: true, roleDetected: 'USER' }));
  const bCross = await client.get(`/api/invoices/${RES.invoiceA}`, auth(tokenB));
  traces.push(buildTrace({ method: 'GET', path: `/api/invoices/${RES.invoiceA}`, response: bCross, authDetected: true, roleDetected: 'USER' }));

  if (aOwn.status === 200 && bCross.status === 200) {
    const sensitiveKeys = Object.keys(bCross.data || {}).filter((k) =>
      ['amount', 'ownerId', 'userId', 'total'].includes(k)
    );
    findings.push(dynamicFinding({
      title: 'Confirmed IDOR — userB read userA invoice',
      category: 'ACCESS_CONTROL',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/routes/invoices.js',
      route: 'GET /api/invoices/:id',
      impact: 'A user can read another user\'s invoice by changing the id in the URL.',
      remediation: 'Scope the lookup by both id and req.user.id (findFirst).',
      evidence: {
        detector: 'authzTestRunner',
        route: 'GET /api/invoices/:id',
        safeProof: 'Local sample target only',
        userAStatus: aOwn.status,
        userBStatus: bCross.status,
        expectedUserBStatus: '403 or 404',
        sensitiveKeys,
      },
      owasp: [OWASP.ACCESS_CONTROL],
      cwe: 'CWE-639',
    }));
  }

  // --- Test 2: admin route reachable by normal user ---
  const adminAsUser = await client.get('/api/admin/users', auth(tokenA));
  traces.push(buildTrace({ method: 'GET', path: '/api/admin/users', response: adminAsUser, authDetected: true, roleDetected: 'USER' }));
  if (adminAsUser.status === 200) {
    findings.push(dynamicFinding({
      title: 'Confirmed broken access control — normal user reached admin route',
      category: 'ACCESS_CONTROL',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/routes/admin.js',
      route: 'GET /api/admin/users',
      impact: 'Any authenticated user can list all users via the admin endpoint.',
      remediation: "Add requireRole('ADMIN') to admin routes.",
      evidence: {
        detector: 'authzTestRunner',
        route: 'GET /api/admin/users',
        safeProof: 'Local sample target only',
        normalUserStatus: adminAsUser.status,
        expectedStatus: '403',
      },
      owasp: [OWASP.ACCESS_CONTROL],
      cwe: 'CWE-285',
    }));
  }

  // --- Test 3: user endpoint leaks passwordHash ---
  const userLeak = await client.get(`/api/users/${RES.userAId}`, auth(tokenAdmin || tokenA));
  const leakTrace = buildTrace({ method: 'GET', path: `/api/users/:id`, response: userLeak, authDetected: true });
  traces.push(leakTrace);
  if (userLeak.status === 200 && leakTrace.sensitiveKeys.length) {
    findings.push(dynamicFinding({
      title: 'Confirmed data exposure — user endpoint returns passwordHash',
      category: 'DATA_EXPOSURE',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/routes/users.js',
      route: 'GET /api/users/:id',
      impact: 'The user endpoint returns sensitive fields (passwordHash) to clients.',
      remediation: 'Select only non-sensitive fields before responding.',
      evidence: {
        detector: 'authzTestRunner',
        route: 'GET /api/users/:id',
        safeProof: 'Local sample target only',
        sensitiveKeys: leakTrace.sensitiveKeys,
        status: userLeak.status,
      },
      owasp: [OWASP.CRYPTO],
      cwe: 'CWE-200',
    }));
  }

  // --- Test 4: client-supplied userId trusted on create ---
  const forged = await client.post(
    '/api/projects',
    { name: 'forged-by-userB', userId: RES.userAId },
    auth(tokenB)
  );
  traces.push(buildTrace({ method: 'POST', path: '/api/projects', response: forged, authDetected: true }));
  if (forged.status < 300 && forged.data && (forged.data.userId === RES.userAId || forged.data.ownerId === RES.userAId)) {
    findings.push(dynamicFinding({
      title: 'Confirmed mass assignment — client-supplied userId trusted',
      category: 'BUSINESS_LOGIC',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/routes/projects.js',
      route: 'POST /api/projects',
      impact: 'A user can create records owned by another user by supplying userId in the body.',
      remediation: 'Set ownership from req.user.id; never trust req.body.userId.',
      evidence: {
        detector: 'authzTestRunner',
        route: 'POST /api/projects',
        safeProof: 'Local sample target only',
        forgedOwner: RES.userAId,
        resultingOwner: forged.data.userId || forged.data.ownerId,
      },
      owasp: [OWASP.ACCESS_CONTROL, OWASP.INSECURE_DESIGN],
      cwe: 'CWE-639',
    }));
  }

  return { findings, traces };
}

function dynamicFinding({ title, category, severity, confidence, filePath, route, impact, remediation, evidence, owasp, cwe }) {
  return {
    detector: 'authzTestRunner',
    title,
    description: `${impact} (verified by a safe local dynamic test against the sample target).`,
    category,
    severity,
    confidence,
    affectedFilePath: filePath,
    affectedRouteKey: route,
    line: null,
    codeSnippet: null,
    evidence,
    impact,
    remediation,
    owaspMapping: owasp,
    cwe,
    fingerprintParts: [category, 'dynamic', route, title],
  };
}

module.exports = { run, USERS, RES };
