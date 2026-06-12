'use strict';

/**
 * ForgeSec AI seed.
 *
 * Creates a demo workspace + user, imports the bundled vulnerable sample
 * target, and runs a REAL static scan so the demo is populated with authentic
 * findings, route maps, data models, generated tests and patch suggestions
 * (no hand-fabricated data). Dynamic sandbox execution is disabled during the
 * seed for determinism; you can run a fresh scan from the UI with it enabled.
 */

const prisma = require('../src/config/prisma');
const { hashPassword } = require('../src/utils/hash');
const projectImport = require('../src/services/projectImport.service');
const reportGenerator = require('../src/services/reportGenerator.service');
const { runScanJob } = require('../src/workers/scan.worker');

const DEMO = {
  email: 'demo@forgesec.dev',
  password: 'password123',
  fullName: 'Demo Engineer',
  workspaceName: 'Demo Security Lab',
  workspaceSlug: 'demo-security-lab',
};

async function reset() {
  // Idempotent: removing the workspace cascades to all its data.
  const existing = await prisma.workspace.findUnique({ where: { slug: DEMO.workspaceSlug } });
  if (existing) {
    await prisma.workspace.delete({ where: { id: existing.id } });
    console.log('Removed previous demo workspace');
  }
}

async function main() {
  console.log('Seeding ForgeSec AI demo data...');
  await reset();

  // User (upsert so the same login keeps working across re-seeds)
  const passwordHash = await hashPassword(DEMO.password);
  const user = await prisma.user.upsert({
    where: { email: DEMO.email },
    update: { passwordHash, fullName: DEMO.fullName },
    create: { email: DEMO.email, passwordHash, fullName: DEMO.fullName },
  });

  // Workspace + membership + settings (sandbox off during seed)
  const workspace = await prisma.workspace.create({
    data: { name: DEMO.workspaceName, slug: DEMO.workspaceSlug },
  });
  await prisma.workspaceMember.create({
    data: { workspaceId: workspace.id, userId: user.id, role: 'OWNER' },
  });
  await prisma.workspaceSetting.create({
    data: { workspaceId: workspace.id, allowSandboxExecution: false },
  });
  console.log(`Created workspace "${workspace.name}" and OWNER membership for ${user.email}`);

  // Import the bundled sample target (copy + index + detect stack)
  const shell = await projectImport.createProjectShell({
    workspaceId: workspace.id,
    userId: user.id,
    name: 'Vulnerable Express Demo',
    description: 'Bundled intentionally-vulnerable sample target for local defensive scanning.',
    sourceType: 'SAMPLE_TARGET',
  });
  const project = await projectImport.runImport(shell, {});
  console.log(`Imported sample target project (${project.id})`);

  // Run a real FULL scan (static; dynamic skipped because sandbox is off)
  const scan = await prisma.scan.create({
    data: {
      workspaceId: workspace.id,
      projectId: project.id,
      scanNumber: 1,
      type: 'FULL',
      status: 'QUEUED',
      createdById: user.id,
    },
  });
  console.log('Running scan pipeline against the sample target...');
  await runScanJob({ scanId: scan.id, projectId: project.id, workspaceId: workspace.id, type: 'FULL' });

  const completed = await prisma.scan.findUnique({ where: { id: scan.id } });
  console.log(`Scan complete — risk ${completed.riskScore}, weakest area ${completed.weakestArea}`);

  // Add a couple of illustrative runtime traces (IAST-lite display) so the
  // runtime view isn't empty before the user runs a sandbox-enabled scan.
  await prisma.runtimeTrace.createMany({
    data: [
      {
        workspaceId: workspace.id,
        projectId: project.id,
        scanId: scan.id,
        method: 'GET',
        path: '/api/invoices/:id',
        statusCode: 200,
        authDetected: true,
        roleDetected: 'USER',
        responseKeys: ['id', 'amount', 'ownerId'],
        sensitiveKeys: ['ownerId'],
        durationMs: 14,
      },
      {
        workspaceId: workspace.id,
        projectId: project.id,
        scanId: scan.id,
        method: 'GET',
        path: '/api/users/:id',
        statusCode: 200,
        authDetected: true,
        roleDetected: 'ADMIN',
        responseKeys: ['id', 'email', 'passwordHash'],
        sensitiveKeys: ['passwordHash'],
        durationMs: 11,
      },
    ],
  });

  // Generate a couple of reports so the Reports page has content.
  for (const type of ['JSON', 'SARIF']) {
    const report = await prisma.report.create({
      data: { workspaceId: workspace.id, projectId: project.id, scanId: scan.id, type, status: 'GENERATING' },
    });
    await reportGenerator.generate(report).catch((e) => console.warn(`Report ${type} failed:`, e.message));
  }

  // Re-enable sandbox execution for the demo workspace going forward.
  await prisma.workspaceSetting.update({
    where: { workspaceId: workspace.id },
    data: { allowSandboxExecution: true },
  });

  const counts = {
    findings: await prisma.finding.count({ where: { workspaceId: workspace.id } }),
    routes: await prisma.routeMap.count({ where: { workspaceId: workspace.id } }),
    models: await prisma.dataModel.count({ where: { workspaceId: workspace.id } }),
    tests: await prisma.generatedTest.count({ where: { workspaceId: workspace.id } }),
    patches: await prisma.patchSuggestion.count({ where: { workspaceId: workspace.id } }),
  };
  console.log('Seed summary:', counts);
  console.log(`\nDemo login → ${DEMO.email} / ${DEMO.password}\n`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
