'use strict';

const prisma = require('../config/prisma');
const { createUnifiedDiff } = require('../utils/createDiff');

// Map a finding to a concrete, copy-pasteable patch suggestion. These are
// guidance patches (before/after + diff + explanation) — never auto-applied.
function buildPatch(finding) {
  const file = finding.affectedFilePath || 'src/app.js';
  const before = (finding.affectedCodeSnippet || '').trim();
  const ev = finding.evidence || {};
  const flag = ev.riskFlag || ev.check || '';

  // Ownership / IDOR
  if (finding.category === 'ACCESS_CONTROL' && /ownership|idor/i.test(finding.title)) {
    return {
      title: 'Scope the lookup to the current user (fix IDOR)',
      description:
        'Filter the record query by both the id AND the authenticated user so one user cannot read another user’s object.',
      beforeSnippet: before || 'const invoice = await prisma.invoice.findUnique({ where: { id } });',
      afterSnippet:
        'const invoice = await prisma.invoice.findFirst({\n  where: {\n    id,\n    userId: req.user.id, // ownership scope\n  },\n});\nif (!invoice) return res.status(404).json({ message: "Not found" });',
      risk: 'Low — narrows the query; ensure req.user is populated by auth middleware.',
      verify: 'Run the generated IDOR test: userB must get 403/404 for userA’s object.',
    };
  }

  // Admin role missing
  if (finding.category === 'ACCESS_CONTROL' && /admin|role/i.test(finding.title)) {
    return {
      title: 'Add a role guard to the admin route',
      description: 'Require an ADMIN role middleware on administrative routes.',
      beforeSnippet: before || "router.get('/api/admin/users', requireAuth, getUsers);",
      afterSnippet: "router.get('/api/admin/users', requireAuth, requireRole('ADMIN'), getUsers);",
      risk: 'Low — adds an authorization check; verify your role middleware exists.',
      verify: 'Run the generated authorization test: a normal user must get 401/403.',
    };
  }

  // Unauthenticated mutation
  if (finding.category === 'ACCESS_CONTROL' && /unauthenticated/i.test(finding.title)) {
    return {
      title: 'Require authentication on the mutation route',
      description: 'Add auth middleware so anonymous callers cannot invoke this state-changing route.',
      beforeSnippet: before || "router.post('/api/projects', createProject);",
      afterSnippet: "router.post('/api/projects', requireAuth, createProject);",
      risk: 'Low — adds an auth gate.',
      verify: 'Unauthenticated request must return 401.',
    };
  }

  // Client-supplied owner id (mass assignment)
  if (finding.category === 'BUSINESS_LOGIC' || /client-supplied/i.test(finding.title)) {
    return {
      title: 'Derive ownership from the session, not the request body',
      description: 'Never trust req.body.userId; set ownership from req.user.id on the server.',
      beforeSnippet: before || 'const project = await prisma.project.create({ data: { ...req.body, userId: req.body.userId } });',
      afterSnippet:
        'const { name, description } = req.body; // allow-list inputs\nconst project = await prisma.project.create({\n  data: { name, description, userId: req.user.id }, // server-set owner\n});',
      risk: 'Low — restricts assignable fields; confirm you pass through all legitimately editable fields.',
      verify: 'Run the generated mass-assignment test: forged userId must be ignored.',
    };
  }

  // Sensitive data exposure
  if (finding.category === 'DATA_EXPOSURE') {
    return {
      title: 'Stop returning sensitive fields',
      description: 'Use an explicit Prisma select (or strip keys) so passwordHash/tokens never reach the client.',
      beforeSnippet: before || 'const user = await prisma.user.findUnique({ where: { id } });\nres.json(user);',
      afterSnippet:
        'const user = await prisma.user.findUnique({\n  where: { id },\n  select: { id: true, fullName: true, email: true, createdAt: true }, // no passwordHash\n});\nres.json(user);',
      risk: 'Low — narrows the returned shape; update clients that relied on removed fields.',
      verify: 'Run the generated data-exposure test: response must not contain passwordHash.',
    };
  }

  // Missing validation
  if (finding.category === 'INPUT_VALIDATION' && /validation/i.test(finding.title)) {
    return {
      title: 'Add request validation',
      description: 'Validate and allow-list the request body before using it.',
      beforeSnippet: before || "router.post('/api/profile', (req, res) => { /* uses req.body directly */ });",
      afterSnippet:
        "const { z } = require('zod');\nconst profileSchema = z.object({ fullName: z.string().min(1).max(120), bio: z.string().max(500).optional() });\n\nrouter.post('/api/profile', requireAuth, (req, res) => {\n  const parsed = profileSchema.safeParse(req.body);\n  if (!parsed.success) return res.status(400).json({ message: 'Validation failed', errors: parsed.error.issues });\n  // use parsed.data\n});",
      risk: 'Low — rejects malformed input; align the schema with expected fields.',
      verify: 'Submit invalid input and expect a 400 response.',
    };
  }

  // JWT secret fallback
  if (flag === 'jwt-fallback' || /jwt secret fallback/i.test(finding.title)) {
    return {
      title: 'Remove the hardcoded JWT secret fallback',
      description: 'Require JWT_SECRET from the environment and fail fast if absent.',
      beforeSnippet: before || "const secret = process.env.JWT_SECRET || 'dev_secret';",
      afterSnippet:
        "const secret = process.env.JWT_SECRET;\nif (!secret) throw new Error('JWT_SECRET is required');",
      risk: 'Low — enforces configuration; set JWT_SECRET in all environments.',
      verify: 'App refuses to start without JWT_SECRET; tokens signed with a strong secret.',
    };
  }

  // CORS
  if (finding.category === 'CONFIGURATION' && /cors/i.test(finding.title)) {
    return {
      title: 'Restrict CORS to trusted origins',
      description: 'Replace wildcard/reflective origins with an explicit allow-list.',
      beforeSnippet: before || "app.use(cors({ origin: '*', credentials: true }));",
      afterSnippet:
        "const allowed = [process.env.CLIENT_URL];\napp.use(cors({ origin: allowed, credentials: true }));",
      risk: 'Low — set CLIENT_URL appropriately for each environment.',
      verify: 'Cross-origin requests from untrusted origins are blocked.',
    };
  }

  // Helmet / headers
  if (finding.category === 'CONFIGURATION' && /helmet|header/i.test(finding.title)) {
    return {
      title: 'Add Helmet security headers',
      description: 'Enable helmet() early in the middleware chain.',
      beforeSnippet: before || 'const app = express();',
      afterSnippet: "const helmet = require('helmet');\nconst app = express();\napp.use(helmet());",
      risk: 'Low — review CSP if you serve inline scripts.',
      verify: 'Security headers (X-Content-Type-Options, etc.) appear in responses.',
    };
  }

  // Rate limiter
  if (finding.category === 'AUTHENTICATION' && /rate limit/i.test(finding.title)) {
    return {
      title: 'Add a rate limiter to auth routes',
      description: 'Throttle login/register to slow brute-force attempts.',
      beforeSnippet: before || "router.post('/api/auth/login', login);",
      afterSnippet:
        "const rateLimit = require('express-rate-limit');\nconst loginLimiter = rateLimit({ windowMs: 15*60*1000, max: 5 });\nrouter.post('/api/auth/login', loginLimiter, login);",
      risk: 'Low — tune limits for your traffic.',
      verify: 'Excessive login attempts return 429.',
    };
  }

  // Generic fallback
  return {
    title: `Remediate: ${finding.title}`,
    description: finding.remediation || 'Apply the remediation guidance for this finding.',
    beforeSnippet: before || null,
    afterSnippet: `// ${finding.remediation || 'Apply remediation as described in the finding.'}`,
    risk: 'Review required.',
    verify: 'Add a regression test asserting the fixed behaviour.',
  };
}

// Build a human-readable description block from a patch spec.
function describe(patch) {
  return [
    patch.description,
    '',
    `Risk of change: ${patch.risk}`,
    `Manual verification: ${patch.verify}`,
  ].join('\n');
}

async function generateForFinding(finding, project) {
  const patch = buildPatch(finding);
  const file = finding.affectedFilePath || 'src/app.js';
  const unifiedDiff =
    patch.beforeSnippet && patch.afterSnippet
      ? createUnifiedDiff(file, patch.beforeSnippet, patch.afterSnippet)
      : null;

  return prisma.patchSuggestion.create({
    data: {
      workspaceId: project.workspaceId,
      projectId: project.id,
      findingId: finding.id,
      title: patch.title,
      description: describe(patch),
      filePath: file,
      beforeSnippet: patch.beforeSnippet || null,
      afterSnippet: patch.afterSnippet,
      unifiedDiff,
      status: 'SUGGESTED',
    },
  });
}

async function generateForTopFindings(findings, project, limit = 5) {
  const ranked = [...findings].slice(0, limit);
  const out = [];
  for (const f of ranked) {
    // eslint-disable-next-line no-await-in-loop
    out.push(await generateForFinding(f, project));
  }
  return out;
}

module.exports = { buildPatch, generateForFinding, generateForTopFindings };
