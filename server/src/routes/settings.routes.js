'use strict';

const express = require('express');
const ctrl = require('../controllers/settings.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const { settingsSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/settings/workspace', ctrl.getWorkspaceSettings);
router.put('/settings/workspace', requireRole('ADMIN'), validate(settingsSchema), ctrl.updateWorkspaceSettings);

module.exports = router;
