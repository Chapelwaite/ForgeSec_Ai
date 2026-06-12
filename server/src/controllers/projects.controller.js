'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');

// Always scope by workspace; never trust a client-supplied workspaceId.
async function loadProject(req) {
  const project = await prisma.project.findFirst({
    where: { id: req.params.id, workspaceId: req.workspaceId },
  });
  if (!project) throw ApiError.notFound('Project not found');
  return project;
}

const list = asyncHandler(async (req, res) => {
  const { search, sourceType, status } = req.query;
  const where = { workspaceId: req.workspaceId };
  if (sourceType) where.sourceType = sourceType;
  if (status) where.status = status;
  if (search) where.name = { contains: String(search), mode: 'insensitive' };

  const projects = await prisma.project.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { findings: true, scans: true, routeMaps: true } },
      scans: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  // Attach severity counts + latest risk per project.
  const enriched = await Promise.all(
    projects.map(async (p) => {
      const grouped = await prisma.finding.groupBy({
        by: ['severity'],
        where: { projectId: p.id, status: { notIn: ['FIXED', 'FALSE_POSITIVE'] } },
        _count: true,
      });
      const severityCounts = Object.fromEntries(grouped.map((g) => [g.severity, g._count]));
      const latestScan = p.scans[0] || null;
      return {
        ...p,
        scans: undefined,
        severityCounts,
        riskScore: latestScan?.riskScore ?? 0,
        weakestArea: latestScan?.weakestArea ?? null,
        lastScanAt: latestScan?.createdAt ?? null,
      };
    })
  );

  res.json({ projects: enriched });
});

const getOne = asyncHandler(async (req, res) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.id, workspaceId: req.workspaceId },
    include: {
      _count: { select: { findings: true, scans: true, routeMaps: true, dataModels: true, files: true } },
      scans: { orderBy: { createdAt: 'desc' }, take: 1 },
      createdBy: { select: { id: true, fullName: true, email: true } },
    },
  });
  if (!project) throw ApiError.notFound('Project not found');

  const grouped = await prisma.finding.groupBy({
    by: ['severity'],
    where: { projectId: project.id, status: { notIn: ['FIXED', 'FALSE_POSITIVE'] } },
    _count: true,
  });
  const severityCounts = Object.fromEntries(grouped.map((g) => [g.severity, g._count]));
  const latestScan = project.scans[0] || null;
  const topFindings = await prisma.finding.findMany({
    where: { projectId: project.id },
    orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
    take: 5,
  });

  res.json({
    project: { ...project, scans: undefined },
    severityCounts,
    latestScan,
    riskScore: latestScan?.riskScore ?? 0,
    weakestArea: latestScan?.weakestArea ?? null,
    topFindings,
  });
});

const create = asyncHandler(async (req, res) => {
  const { slugify } = require('../utils/slugify');
  let slug = slugify(req.body.name);
  // ensure unique within workspace
  let n = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await prisma.project.findUnique({ where: { workspaceId_slug: { workspaceId: req.workspaceId, slug } } })) {
    n += 1;
    slug = `${slugify(req.body.name)}-${n}`;
  }
  const project = await prisma.project.create({
    data: {
      workspaceId: req.workspaceId,
      name: req.body.name,
      slug,
      description: req.body.description || null,
      sourceType: req.body.sourceType || 'MANUAL',
      repoUrl: req.body.repoUrl || null,
      githubOwner: req.body.githubOwner || null,
      githubRepo: req.body.githubRepo || null,
      githubBranch: req.body.githubBranch || null,
      status: req.body.sourceType === 'MANUAL' ? 'READY' : 'IMPORTING',
      createdById: req.user.id,
    },
  });
  await audit.record({ workspaceId: req.workspaceId, userId: req.user.id, action: 'project.create', entityType: 'Project', entityId: project.id });
  res.status(201).json({ project });
});

const update = asyncHandler(async (req, res) => {
  await loadProject(req);
  const project = await prisma.project.update({
    where: { id: req.params.id },
    data: { name: req.body.name, description: req.body.description },
  });
  res.json({ project });
});

const archive = asyncHandler(async (req, res) => {
  await loadProject(req);
  const project = await prisma.project.update({ where: { id: req.params.id }, data: { status: 'ARCHIVED' } });
  await audit.record({ workspaceId: req.workspaceId, userId: req.user.id, action: 'project.archive', entityType: 'Project', entityId: project.id });
  res.json({ project });
});

const remove = asyncHandler(async (req, res) => {
  await loadProject(req);
  await prisma.project.delete({ where: { id: req.params.id } });
  await audit.record({ workspaceId: req.workspaceId, userId: req.user.id, action: 'project.delete', entityType: 'Project', entityId: req.params.id });
  res.json({ ok: true });
});

module.exports = { list, getOne, create, update, archive, remove };
