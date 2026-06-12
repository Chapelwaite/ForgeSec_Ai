'use strict';

const express = require('express');
const ctrl = require('../controllers/patches.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const { patchStatusSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/projects/:id/patches', ctrl.listForProject);
router.get('/patches/:id', ctrl.getOne);
router.patch('/patches/:id/status', requireRole('ENGINEER'), validate(patchStatusSchema), ctrl.updateStatus);

module.exports = router;
