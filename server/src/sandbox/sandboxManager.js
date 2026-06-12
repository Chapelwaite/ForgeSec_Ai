'use strict';

const prisma = require('../config/prisma');
const logger = require('../config/logger');
const sampleTargetRunner = require('./sampleTargetRunner');
const authzTestRunner = require('./authzTestRunner');
const safeDastRunner = require('./safeDastRunner');

const log = logger.child('sandboxManager');

// Run the safe dynamic phase for a scan. Returns { findings, traces, ran }.
// Always best-effort: any failure degrades gracefully to static-only results.
async function runDynamicPhase({ project, scanId, routes, settings, onLog = () => {} }) {
  const result = { findings: [], traces: [], ran: false, reason: null };

  // Safety gates.
  const allowSandbox = settings ? settings.allowSandboxExecution : true;
  if (!allowSandbox) {
    result.reason = 'Sandbox execution disabled in workspace settings (safe mode)';
    return result;
  }
  // v1 only runs dynamic validation for the bundled, owned sample target.
  if (project.sourceType !== 'SAMPLE_TARGET') {
    result.reason = 'Dynamic validation is limited to the bundled sample target in v1';
    return result;
  }

  const sandbox = await prisma.sandboxRun.create({
    data: { workspaceId: project.workspaceId, projectId: project.id, scanId, status: 'PREPARING', logs: [] },
  });
  const logs = [];
  const pushLog = (line) => {
    logs.push(line);
    onLog(line);
  };

  let child = null;
  try {
    await prisma.sandboxRun.update({ where: { id: sandbox.id }, data: { status: 'INSTALLING' } });
    const started = await sampleTargetRunner.start(project, { onLog: pushLog });
    child = started.child;
    await prisma.sandboxRun.update({
      where: { id: sandbox.id },
      data: { status: 'RUNNING', baseUrl: started.baseUrl, startedAt: new Date(), logs },
    });

    const authz = await authzTestRunner.run({ baseUrl: started.baseUrl, project });
    const dast = await safeDastRunner.run({ baseUrl: started.baseUrl, routes });

    result.findings = [...authz.findings, ...dast.findings];
    const traces = [...authz.traces, ...dast.traces];

    // Persist runtime traces.
    await prisma.runtimeTrace.deleteMany({ where: { projectId: project.id, scanId } });
    if (traces.length) {
      await prisma.runtimeTrace.createMany({
        data: traces.map((t) => ({
          workspaceId: project.workspaceId,
          projectId: project.id,
          scanId,
          method: t.method,
          path: t.path,
          statusCode: t.statusCode,
          authDetected: t.authDetected,
          roleDetected: t.roleDetected || null,
          responseKeys: t.responseKeys || [],
          sensitiveKeys: t.sensitiveKeys || [],
          durationMs: t.durationMs || null,
          errorMessage: t.errorMessage || null,
        })),
      });
    }
    result.traces = traces;
    result.ran = true;

    pushLog(`Dynamic phase complete: ${result.findings.length} findings, ${traces.length} traces`);
    await prisma.sandboxRun.update({
      where: { id: sandbox.id },
      data: { status: 'STOPPED', stoppedAt: new Date(), logs },
    });
  } catch (err) {
    log.warn(`Dynamic phase failed (degrading to static-only): ${err.message}`);
    result.reason = `Sandbox dynamic phase failed: ${err.message}`;
    await prisma.sandboxRun.update({
      where: { id: sandbox.id },
      data: { status: 'FAILED', stoppedAt: new Date(), logs: [...logs, `ERROR: ${err.message}`] },
    });
  } finally {
    sampleTargetRunner.stop(child);
  }

  return result;
}

module.exports = { runDynamicPhase };
