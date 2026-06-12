'use strict';

const prisma = require('../config/prisma');
const logger = require('../config/logger');

const fileIndex = require('../services/fileIndex.service');
const { detectStack } = require('../services/stackDetector.service');
const routeMapper = require('../services/routeMapper.service');
const dataModelMapper = require('../services/dataModelMapper.service');
const sastScanner = require('../services/sastScanner.service');
const secretScanner = require('../services/secretScanner.service');
const dependencyScanner = require('../services/dependencyScanner.service');
const configScanner = require('../services/configScanner.service');
const authzHeuristicScanner = require('../scanners/authzHeuristicScanner');
const findingEngine = require('../services/findingEngine.service');
const riskScoring = require('../services/riskScoring.service');
const testGenerator = require('../services/testGenerator.service');
const patchGenerator = require('../services/patchGenerator.service');
const sandboxManager = require('../sandbox/sandboxManager');
const workspaceService = require('../services/workspace.service');
const audit = require('../services/audit.service');

const log = logger.child('scan');

// Which steps each scan type runs.
function phasesFor(type) {
  const all = { map: true, sast: true, secrets: true, deps: true, config: true, authz: true, dynamic: true, gen: true };
  switch (type) {
    case 'SAST':
      return { map: true, sast: true, secrets: true, config: false, deps: false, authz: false, dynamic: false, gen: false };
    case 'DEPENDENCY':
      return { map: false, sast: false, secrets: false, deps: true, config: false, authz: false, dynamic: false, gen: false };
    case 'CONFIG':
      return { map: false, sast: false, secrets: false, deps: false, config: true, authz: false, dynamic: false, gen: false };
    case 'DAST':
      return { map: true, sast: false, secrets: false, deps: false, config: false, authz: false, dynamic: true, gen: false };
    case 'IAST':
      return { map: true, sast: false, secrets: false, deps: false, config: false, authz: false, dynamic: true, gen: false };
    case 'AUTHZ':
      return { map: true, sast: false, secrets: false, deps: false, config: false, authz: true, dynamic: true, gen: true };
    case 'PATCH_VALIDATION':
      return { map: true, sast: true, secrets: false, deps: false, config: false, authz: true, dynamic: false, gen: false };
    case 'FULL':
    default:
      return all;
  }
}

// A small helper that materialises ScanJob rows and tracks progress/logs.
class JobTracker {
  constructor(scan) {
    this.scan = scan;
    this.steps = [];
  }
  async step(name, fn) {
    const job = await prisma.scanJob.create({
      data: {
        workspaceId: this.scan.workspaceId,
        projectId: this.scan.projectId,
        scanId: this.scan.id,
        name,
        status: 'RUNNING',
        progress: 0,
        startedAt: new Date(),
        logs: [`Started ${name}`],
      },
    });
    const logs = [`Started ${name}`];
    const append = (line) => {
      logs.push(line);
      return prisma.scanJob.update({ where: { id: job.id }, data: { logs } }).catch(() => {});
    };
    try {
      const out = await fn(append);
      await prisma.scanJob.update({
        where: { id: job.id },
        data: { status: 'COMPLETED', progress: 100, finishedAt: new Date(), logs: [...logs, `Completed ${name}`] },
      });
      return out;
    } catch (err) {
      await prisma.scanJob.update({
        where: { id: job.id },
        data: { status: 'FAILED', finishedAt: new Date(), logs: [...logs, `ERROR: ${err.message}`] },
      });
      throw err;
    }
  }
}

async function runScanJob(data) {
  const { scanId } = data;
  const scan = await prisma.scan.findUnique({ where: { id: scanId } });
  if (!scan) throw new Error(`Scan ${scanId} not found`);
  if (scan.status === 'CANCELLED') return { cancelled: true };

  const project = await prisma.project.findUnique({ where: { id: scan.projectId } });
  if (!project) throw new Error(`Project ${scan.projectId} not found`);

  const phases = phasesFor(scan.type);
  const tracker = new JobTracker(scan);
  const settings = await workspaceService.getSettings(scan.workspaceId).catch(() => null);

  await prisma.scan.update({ where: { id: scan.id }, data: { status: 'RUNNING', startedAt: new Date() } });
  log.info(`Scan ${scan.id} (${scan.type}) started for project ${project.id}`);

  try {
    // --- Load & index files ---
    const { files } = await tracker.step('Index & detect stack', async (append) => {
      const loaded = fileIndex.loadAnalyzableFiles(project);
      await append(`Loaded ${loaded.length} analyzable files`);
      const detectedStack = detectStack(project, loaded);
      await prisma.project.update({ where: { id: project.id }, data: { detectedStack } }).catch(() => {});
      await append(`Detected stack: ${detectedStack.backend || '?'} / ${detectedStack.orm || '?'}`);
      return { files: loaded };
    });

    const ctx = { project, scanId: scan.id, files, routes: [], models: [] };

    // --- Mapping ---
    if (phases.map) {
      ctx.routes = await tracker.step('Map routes', async (append) => {
        const routes = await routeMapper.mapRoutes({ project, scanId: scan.id, files });
        await append(`Mapped ${routes.length} routes`);
        return routes;
      });
      ctx.models = await tracker.step('Map data models', async (append) => {
        const models = await dataModelMapper.mapDataModels({ project, files });
        await append(`Mapped ${models.length} data models`);
        return models;
      });
    }

    // --- Static scanners ---
    const rawFindings = [];
    if (phases.sast) {
      await tracker.step('SAST analysis', async (append) => {
        const f = sastScanner.run(ctx);
        rawFindings.push(...f);
        await append(`SAST produced ${f.length} findings`);
      });
    }
    if (phases.secrets) {
      await tracker.step('Secret scanning', async (append) => {
        const f = await secretScanner.run(ctx);
        rawFindings.push(...f);
        await append(`Secret scan produced ${f.length} findings`);
      });
    }
    if (phases.deps) {
      await tracker.step('Dependency analysis', async (append) => {
        const f = await dependencyScanner.run(ctx);
        rawFindings.push(...f);
        await append(`Dependency scan produced ${f.length} findings`);
      });
    }
    if (phases.config) {
      await tracker.step('Configuration analysis', async (append) => {
        const f = configScanner.run(ctx);
        rawFindings.push(...f);
        await append(`Config scan produced ${f.length} findings`);
      });
    }
    if (phases.authz) {
      await tracker.step('Access-control heuristics', async (append) => {
        const f = authzHeuristicScanner.scan(ctx);
        rawFindings.push(...f);
        await append(`Access-control heuristics produced ${f.length} findings`);
      });
    }

    // --- Safe dynamic validation (sandbox) ---
    let dynamicResult = { findings: [], traces: [], ran: false, reason: 'not requested' };
    if (phases.dynamic) {
      dynamicResult = await tracker.step('Safe dynamic validation', async (append) => {
        const r = await sandboxManager.runDynamicPhase({
          project,
          scanId: scan.id,
          routes: ctx.routes,
          settings,
          onLog: (line) => append(line),
        });
        await append(r.ran ? `Dynamic phase ran: ${r.findings.length} findings` : `Dynamic phase skipped: ${r.reason}`);
        return r;
      });
      rawFindings.push(...dynamicResult.findings);
    }

    // --- Ingest findings ---
    const { findings } = await tracker.step('Normalise & dedupe findings', async (append) => {
      const res = await findingEngine.ingest({ project, scanId: scan.id, rawFindings, routes: ctx.routes });
      await append(`${res.created} new, ${res.updated} updated findings`);
      return res;
    });

    // --- Risk scoring ---
    const allProjectFindings = await prisma.finding.findMany({ where: { projectId: project.id } });
    const risk = riskScoring.score(allProjectFindings);

    // --- Generate tests & patches ---
    let tests = [];
    let patches = [];
    if (phases.gen) {
      await tracker.step('Generate tests & patches', async (append) => {
        const topFindings = findings
          .filter((f) => ['ACCESS_CONTROL', 'DATA_EXPOSURE', 'BUSINESS_LOGIC', 'AUTHENTICATION', 'INPUT_VALIDATION'].includes(f.category))
          .sort((a, b) => severityRank(b.severity) - severityRank(a.severity));
        tests = await testGenerator.generateForTopFindings(topFindings, project, scan.id, 5);
        patches = await patchGenerator.generateForTopFindings(topFindings, project, 5);
        await append(`Generated ${tests.length} tests and ${patches.length} patch suggestions`);
      });
    }

    // --- Summary & completion ---
    const summary = {
      filesAnalyzed: files.length,
      routesMapped: ctx.routes.length,
      modelsMapped: ctx.models.length,
      findingsCreated: findings.length,
      critical: risk.severityCounts.CRITICAL || 0,
      high: risk.severityCounts.HIGH || 0,
      medium: risk.severityCounts.MEDIUM || 0,
      low: risk.severityCounts.LOW || 0,
      info: risk.severityCounts.INFO || 0,
      riskScore: risk.riskScore,
      weakestArea: risk.weakestArea,
      testsGenerated: tests.length,
      patchesGenerated: patches.length,
      dynamicRan: dynamicResult.ran,
      dynamicReason: dynamicResult.reason,
    };

    await prisma.scan.update({
      where: { id: scan.id },
      data: {
        status: 'COMPLETED',
        finishedAt: new Date(),
        summary,
        riskScore: risk.riskScore,
        weakestArea: risk.weakestArea,
      },
    });

    await audit.record({
      workspaceId: scan.workspaceId,
      userId: scan.createdById,
      action: 'scan.complete',
      entityType: 'Scan',
      entityId: scan.id,
      metadata: { riskScore: risk.riskScore, weakestArea: risk.weakestArea },
    });

    log.info(`Scan ${scan.id} completed — risk ${risk.riskScore}, weakest ${risk.weakestArea}`);
    return { summary };
  } catch (err) {
    log.error(`Scan ${scan.id} failed:`, err.message);
    await prisma.scan.update({
      where: { id: scan.id },
      data: { status: 'FAILED', finishedAt: new Date(), errorMessage: err.message },
    });
    throw err;
  }
}

function severityRank(sev) {
  return ['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].indexOf(sev);
}

module.exports = { runScanJob, phasesFor };
