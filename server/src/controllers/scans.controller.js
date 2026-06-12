'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { enqueueScan } = require('../config/queues');
const { parsePagination, buildMeta } = require('../utils/pagination');

const list = asyncHandler(async (req, res) => {
  const { projectId, status, type } = req.query;
  const where = { workspaceId: req.workspaceId };
  if (projectId) where.projectId = String(projectId);
  if (status) where.status = status;
  if (type) where.type = type;
  const { skip, take, page, pageSize } = parsePagination(req.query);

  const [scans, total] = await Promise.all([
    prisma.scan.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      include: {
        project: { select: { id: true, name: true } },
        createdBy: { select: { id: true, fullName: true } },
        _count: { select: { findings: true } },
      },
    }),
    prisma.scan.count({ where }),
  ]);
  res.json({ scans, meta: buildMeta({ page, pageSize, total }) });
});

const create = asyncHandler(async (req, res) => {
  const { projectId, type } = req.body;
  const project = await prisma.project.findFirst({ where: { id: projectId, workspaceId: req.workspaceId } });
  if (!project) throw ApiError.notFound('Project not found');
  if (project.status === 'IMPORTING') throw ApiError.badRequest('Project is still importing');

  const count = await prisma.scan.count({ where: { projectId } });
  const scan = await prisma.scan.create({
    data: {
      workspaceId: req.workspaceId,
      projectId,
      scanNumber: count + 1,
      type: type || 'FULL',
      status: 'QUEUED',
      createdById: req.user.id,
    },
  });
  await enqueueScan({ scanId: scan.id, projectId, workspaceId: req.workspaceId, type: scan.type });
  await audit.record({ workspaceId: req.workspaceId, userId: req.user.id, action: 'scan.start', entityType: 'Scan', entityId: scan.id, metadata: { type: scan.type } });
  res.status(201).json({ scan });
});

const getOne = asyncHandler(async (req, res) => {
  const scan = await prisma.scan.findFirst({
    where: { id: req.params.id, workspaceId: req.workspaceId },
    include: {
      project: { select: { id: true, name: true, detectedStack: true } },
      createdBy: { select: { id: true, fullName: true } },
      jobs: { orderBy: { createdAt: 'asc' } },
      _count: { select: { findings: true, generatedTests: true, reports: true, runtimeTraces: true } },
    },
  });
  if (!scan) throw ApiError.notFound('Scan not found');
  res.json({ scan });
});

const cancel = asyncHandler(async (req, res) => {
  const scan = await prisma.scan.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!scan) throw ApiError.notFound('Scan not found');
  if (!['QUEUED', 'RUNNING'].includes(scan.status)) {
    throw ApiError.badRequest(`Cannot cancel a ${scan.status} scan`);
  }
  const updated = await prisma.scan.update({ where: { id: scan.id }, data: { status: 'CANCELLED', finishedAt: new Date() } });
  res.json({ scan: updated });
});

const jobs = asyncHandler(async (req, res) => {
  const scan = await prisma.scan.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId }, select: { id: true } });
  if (!scan) throw ApiError.notFound('Scan not found');
  const list = await prisma.scanJob.findMany({ where: { scanId: scan.id }, orderBy: { createdAt: 'asc' } });
  res.json({ jobs: list });
});

const logs = asyncHandler(async (req, res) => {
  const scan = await prisma.scan.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId }, select: { id: true, status: true } });
  if (!scan) throw ApiError.notFound('Scan not found');
  const jobRows = await prisma.scanJob.findMany({ where: { scanId: scan.id }, orderBy: { createdAt: 'asc' } });
  const lines = [];
  for (const j of jobRows) {
    for (const l of j.logs || []) lines.push(`[${j.name}] ${l}`);
  }
  res.json({ status: scan.status, logs: lines });
});

module.exports = { list, create, getOne, cancel, jobs, logs };
