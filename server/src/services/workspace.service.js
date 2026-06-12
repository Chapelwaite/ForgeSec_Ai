'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

async function getCurrent(workspaceId) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { setting: true, _count: { select: { projects: true, members: true } } },
  });
  if (!workspace) throw ApiError.notFound('Workspace not found');
  return workspace;
}

async function updateCurrent(workspaceId, { name }) {
  return prisma.workspace.update({ where: { id: workspaceId }, data: { name } });
}

async function listMembers(workspaceId) {
  return prisma.workspaceMember.findMany({
    where: { workspaceId },
    include: { user: { select: { id: true, fullName: true, email: true, createdAt: true } } },
    orderBy: { createdAt: 'asc' },
  });
}

async function getSettings(workspaceId) {
  let setting = await prisma.workspaceSetting.findUnique({ where: { workspaceId } });
  if (!setting) {
    setting = await prisma.workspaceSetting.create({ data: { workspaceId } });
  }
  return setting;
}

async function updateSettings(workspaceId, data) {
  await getSettings(workspaceId); // ensure exists
  return prisma.workspaceSetting.update({ where: { workspaceId }, data });
}

module.exports = { getCurrent, updateCurrent, listMembers, getSettings, updateSettings };
