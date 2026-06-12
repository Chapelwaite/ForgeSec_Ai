'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

async function assertProject(req) {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId }, select: { id: true } });
  if (!project) throw ApiError.notFound('Project not found');
  return project;
}

const list = asyncHandler(async (req, res) => {
  await assertProject(req);
  const routes = await prisma.routeMap.findMany({
    where: { projectId: req.params.id, workspaceId: req.workspaceId },
    orderBy: [{ path: 'asc' }],
  });
  res.json({ routes });
});

const getOne = asyncHandler(async (req, res) => {
  const route = await prisma.routeMap.findFirst({
    where: { id: req.params.routeId, projectId: req.params.id, workspaceId: req.workspaceId },
    include: { findings: true },
  });
  if (!route) throw ApiError.notFound('Route not found');
  res.json({ route });
});

module.exports = { list, getOne };
