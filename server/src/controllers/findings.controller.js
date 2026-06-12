'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const testGenerator = require('../services/testGenerator.service');
const patchGenerator = require('../services/patchGenerator.service');
const { parsePagination, buildMeta } = require('../utils/pagination');

const list = asyncHandler(async (req, res) => {
  const { projectId, severity, category, status, confidence, search } = req.query;
  const where = { workspaceId: req.workspaceId };
  if (projectId) where.projectId = String(projectId);
  if (severity) where.severity = severity;
  if (category) where.category = category;
  if (status) where.status = status;
  if (confidence) where.confidence = confidence;
  if (search) where.title = { contains: String(search), mode: 'insensitive' };

  const { skip, take, page, pageSize } = parsePagination(req.query, { defaultPageSize: 25 });
  const [findings, total] = await Promise.all([
    prisma.finding.findMany({
      where,
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
      skip,
      take,
      include: {
        project: { select: { id: true, name: true } },
        affectedRoute: { select: { id: true, method: true, path: true } },
      },
    }),
    prisma.finding.count({ where }),
  ]);
  res.json({ findings, meta: buildMeta({ page, pageSize, total }) });
});

const getOne = asyncHandler(async (req, res) => {
  const finding = await prisma.finding.findFirst({
    where: { id: req.params.id, workspaceId: req.workspaceId },
    include: {
      project: { select: { id: true, name: true } },
      affectedRoute: true,
      generatedTests: true,
      patchSuggestions: true,
      events: { orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, fullName: true } } } },
    },
  });
  if (!finding) throw ApiError.notFound('Finding not found');
  res.json({ finding });
});

const updateStatus = asyncHandler(async (req, res) => {
  const finding = await prisma.finding.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!finding) throw ApiError.notFound('Finding not found');
  const updated = await prisma.finding.update({ where: { id: finding.id }, data: { status: req.body.status } });
  await prisma.findingEvent.create({
    data: {
      workspaceId: req.workspaceId,
      findingId: finding.id,
      userId: req.user.id,
      type: 'status_change',
      message: req.body.message || `Status changed to ${req.body.status}`,
      metadata: { from: finding.status, to: req.body.status },
    },
  });
  await audit.record({ workspaceId: req.workspaceId, userId: req.user.id, action: 'finding.status', entityType: 'Finding', entityId: finding.id, metadata: { status: req.body.status } });
  res.json({ finding: updated });
});

const addEvent = asyncHandler(async (req, res) => {
  const finding = await prisma.finding.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!finding) throw ApiError.notFound('Finding not found');
  const event = await prisma.findingEvent.create({
    data: {
      workspaceId: req.workspaceId,
      findingId: finding.id,
      userId: req.user.id,
      type: req.body.type,
      message: req.body.message,
      metadata: req.body.metadata || undefined,
    },
  });
  res.status(201).json({ event });
});

const generateTest = asyncHandler(async (req, res) => {
  const finding = await prisma.finding.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!finding) throw ApiError.notFound('Finding not found');
  const project = await prisma.project.findUnique({ where: { id: finding.projectId } });
  const test = await testGenerator.generateForFinding(finding, project, finding.scanId);
  res.status(201).json({ test });
});

const generatePatch = asyncHandler(async (req, res) => {
  const finding = await prisma.finding.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!finding) throw ApiError.notFound('Finding not found');
  const project = await prisma.project.findUnique({ where: { id: finding.projectId } });
  const patch = await patchGenerator.generateForFinding(finding, project);
  res.status(201).json({ patch });
});

module.exports = { list, getOne, updateStatus, addEvent, generateTest, generatePatch };
