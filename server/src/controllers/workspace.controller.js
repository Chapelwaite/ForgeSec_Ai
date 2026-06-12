'use strict';

const asyncHandler = require('../utils/asyncHandler');
const workspaceService = require('../services/workspace.service');

const getCurrent = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.getCurrent(req.workspaceId);
  res.json({ workspace, role: req.membership.role });
});

const updateCurrent = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.updateCurrent(req.workspaceId, req.body);
  res.json({ workspace });
});

const listMembers = asyncHandler(async (req, res) => {
  const members = await workspaceService.listMembers(req.workspaceId);
  res.json({ members });
});

module.exports = { getCurrent, updateCurrent, listMembers };
