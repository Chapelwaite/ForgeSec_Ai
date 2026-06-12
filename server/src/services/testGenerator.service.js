'use strict';

const prisma = require('../config/prisma');
const { slugify } = require('../utils/slugify');

// Parse a "METHOD /path" route key out of a finding's evidence/title.
function routeKeyFrom(finding) {
  const ev = finding.evidence || {};
  if (ev.route) return ev.route;
  const m = (finding.title || '').match(/\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[\S]*)/);
  return m ? `${m[1]} ${m[2]}` : null;
}

function splitRoute(key) {
  if (!key) return { method: 'get', path: '/api/resource/:id' };
  const [method, path] = key.split(' ');
  return { method: (method || 'GET').toLowerCase(), path: path || '/api/resource/:id' };
}

const HEADER = `/**
 * ForgeSec AI — generated regression test (Jest + Supertest).
 *
 * SAFETY: This test exercises ONLY a local app you control. Update the import
 * path to your Express app and the test-user credentials before running.
 *
 *   npm i -D jest supertest
 *   npx jest <thisFile>
 */
const request = require('supertest');
// TODO: point this at your Express app/server export:
const app = require('../../src/app');

// TODO: replace with real local test-user logins.
async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}
`;

function buildContent(finding, project) {
  const key = routeKeyFrom(finding);
  const { method, path } = splitRoute(key);
  const concretePath = path.replace(/:(\w+)/g, '1'); // naive id substitution

  switch (finding.category) {
    case 'ACCESS_CONTROL':
      if (/admin|role/i.test(finding.title)) {
        return {
          name: `Authorization: non-admin blocked from ${key || path}`,
          framework: 'SUPERTEST',
          content: `${HEADER}
describe('Access control: ${key || path}', () => {
  it('rejects a normal user from the admin route (expect 403/401/404)', async () => {
    const userToken = await login('user_a@demo.local', 'password123');
    const res = await request(app)
      .${method}('${concretePath}')
      .set('Authorization', \`Bearer \${userToken}\`);
    expect([401, 403, 404]).toContain(res.status);
  });

  it('allows an admin (expect 2xx)', async () => {
    const adminToken = await login('admin@demo.local', 'password123');
    const res = await request(app)
      .${method}('${concretePath}')
      .set('Authorization', \`Bearer \${adminToken}\`);
    expect(res.status).toBeLessThan(300);
  });
});
`,
        };
      }
      return {
        name: `IDOR: userB cannot access userA resource ${key || path}`,
        framework: 'SUPERTEST',
        content: `${HEADER}
describe('Object-level authorization: ${key || path}', () => {
  it('lets the owner (userA) access their own resource', async () => {
    const tokenA = await login('user_a@demo.local', 'password123');
    const res = await request(app)
      .${method}('${concretePath}')
      .set('Authorization', \`Bearer \${tokenA}\`);
    expect(res.status).toBeLessThan(300);
  });

  it('blocks a different user (userB) from the same resource (expect 403/404)', async () => {
    const tokenB = await login('user_b@demo.local', 'password123');
    const res = await request(app)
      .${method}('${concretePath}')
      .set('Authorization', \`Bearer \${tokenB}\`);
    expect([403, 404]).toContain(res.status);
  });

  it('rejects unauthenticated access (expect 401)', async () => {
    const res = await request(app).${method}('${concretePath}');
    expect(res.status).toBe(401);
  });
});
`,
      };

    case 'DATA_EXPOSURE':
      return {
        name: `Response must not leak sensitive fields ${key || path}`,
        framework: 'SUPERTEST',
        content: `${HEADER}
describe('Data exposure: ${key || path}', () => {
  it('does not return passwordHash/token/secret fields', async () => {
    const token = await login('admin@demo.local', 'password123');
    const res = await request(app)
      .${method}('${concretePath}')
      .set('Authorization', \`Bearer \${token}\`);
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/passwordHash|"password"|refreshToken|apiKey|secret/i);
  });
});
`,
      };

    case 'BUSINESS_LOGIC':
      return {
        name: `Server ignores client-supplied owner id ${key || path}`,
        framework: 'SUPERTEST',
        content: `${HEADER}
describe('Mass assignment: ${key || path}', () => {
  it('ignores userId/ownerId supplied in the request body', async () => {
    const tokenA = await login('user_a@demo.local', 'password123');
    const res = await request(app)
      .${method}('${concretePath}')
      .set('Authorization', \`Bearer \${tokenA}\`)
      .send({ name: 'forged', userId: 'some-other-user-id', ownerId: 'some-other-user-id' });
    // The created/updated record must belong to the authenticated user, not the forged id.
    if (res.body && (res.body.userId || res.body.ownerId)) {
      expect([res.body.userId, res.body.ownerId]).not.toContain('some-other-user-id');
    }
    expect(res.status).toBeLessThan(500);
  });
});
`,
      };

    case 'AUTHENTICATION':
      return {
        name: `Route requires authentication ${key || path}`,
        framework: 'SUPERTEST',
        content: `${HEADER}
describe('Authentication: ${key || path}', () => {
  it('rejects requests without a token (expect 401)', async () => {
    const res = await request(app).${method}('${concretePath}');
    expect(res.status).toBe(401);
  });
});
`,
      };

    default:
      return {
        name: `Regression guard for: ${finding.title}`,
        framework: 'SUPERTEST',
        content: `${HEADER}
// Generated placeholder regression test for a ${finding.category} finding.
// Review the finding evidence and assert the fixed behaviour here.
describe('${finding.title.replace(/'/g, "\\'")}', () => {
  it('TODO: assert the remediated behaviour', async () => {
    expect(true).toBe(true);
  });
});
`,
      };
  }
}

// Generate (and persist) a test for a single finding.
async function generateForFinding(finding, project, scanId = null) {
  const built = buildContent(finding, project);
  const fileName = `tests/security/${slugify(built.name)}.test.js`;
  return prisma.generatedTest.create({
    data: {
      workspaceId: project.workspaceId,
      projectId: project.id,
      findingId: finding.id,
      scanId,
      testName: built.name,
      framework: built.framework,
      filePath: fileName,
      content: built.content,
      status: 'GENERATED',
    },
  });
}

// Generate tests for the top findings of a scan (used by the scan pipeline).
async function generateForTopFindings(findings, project, scanId, limit = 5) {
  const ranked = [...findings]
    .filter((f) => ['ACCESS_CONTROL', 'DATA_EXPOSURE', 'BUSINESS_LOGIC', 'AUTHENTICATION'].includes(f.category))
    .slice(0, limit);
  const out = [];
  for (const f of ranked) {
    // eslint-disable-next-line no-await-in-loop
    out.push(await generateForFinding(f, project, scanId));
  }
  return out;
}

module.exports = { generateForFinding, generateForTopFindings, buildContent };
