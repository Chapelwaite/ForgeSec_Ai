'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

async function assertProject(req) {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId }, select: { id: true } });
  if (!project) throw ApiError.notFound('Project not found');
}

const list = asyncHandler(async (req, res) => {
  await assertProject(req);
  const models = await prisma.dataModel.findMany({
    where: { projectId: req.params.id, workspaceId: req.workspaceId },
    orderBy: { name: 'asc' },
  });
  res.json({ models });
});

const getOne = asyncHandler(async (req, res) => {
  const model = await prisma.dataModel.findFirst({
    where: { id: req.params.modelId, projectId: req.params.id, workspaceId: req.workspaceId },
  });
  if (!model) throw ApiError.notFound('Data model not found');
  res.json({ model });
});

module.exports = { list, getOne };
