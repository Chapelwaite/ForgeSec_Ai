'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const listForProject = asyncHandler(async (req, res) => {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId }, select: { id: true } });
  if (!project) throw ApiError.notFound('Project not found');
  const patches = await prisma.patchSuggestion.findMany({
    where: { projectId: req.params.id, workspaceId: req.workspaceId },
    orderBy: { createdAt: 'desc' },
    include: { finding: { select: { id: true, title: true, severity: true, category: true } } },
  });
  res.json({ patches });
});

const getOne = asyncHandler(async (req, res) => {
  const patch = await prisma.patchSuggestion.findFirst({
    where: { id: req.params.id, workspaceId: req.workspaceId },
    include: { finding: { select: { id: true, title: true } } },
  });
  if (!patch) throw ApiError.notFound('Patch not found');
  res.json({ patch });
});

const updateStatus = asyncHandler(async (req, res) => {
  const patch = await prisma.patchSuggestion.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!patch) throw ApiError.notFound('Patch not found');
  const updated = await prisma.patchSuggestion.update({ where: { id: patch.id }, data: { status: req.body.status } });
  res.json({ patch: updated });
});

module.exports = { listForProject, getOne, updateStatus };
