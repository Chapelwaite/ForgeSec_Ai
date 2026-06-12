'use strict';

const express = require('express');
const ctrl = require('../controllers/workspace.controller');
const dashboardCtrl = require('../controllers/dashboard.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const { updateWorkspaceSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/workspace/current', ctrl.getCurrent);
router.put('/workspace/current', requireRole('ADMIN'), validate(updateWorkspaceSchema), ctrl.updateCurrent);
router.get('/workspace/members', requireRole('ADMIN'), ctrl.listMembers);

// Dashboard overview is workspace-scoped, available to all members.
router.get('/dashboard', dashboardCtrl.overview);

module.exports = router;
