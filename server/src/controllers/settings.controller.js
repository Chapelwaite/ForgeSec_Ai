'use strict';

const asyncHandler = require('../utils/asyncHandler');
const workspaceService = require('../services/workspace.service');
const audit = require('../services/audit.service');

const getWorkspaceSettings = asyncHandler(async (req, res) => {
  const settings = await workspaceService.getSettings(req.workspaceId);
  res.json({ settings });
});

const updateWorkspaceSettings = asyncHandler(async (req, res) => {
  const settings = await workspaceService.updateSettings(req.workspaceId, req.body);
  await audit.record({
    workspaceId: req.workspaceId,
    userId: req.user.id,
    action: 'settings.update',
    entityType: 'WorkspaceSetting',
    entityId: settings.id,
    metadata: req.body,
  });
  res.json({ settings });
});

module.exports = { getWorkspaceSettings, updateWorkspaceSettings };
