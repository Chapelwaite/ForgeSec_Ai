'use strict';

const express = require('express');
const ctrl = require('../controllers/scans.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const rl = require('../middleware/rateLimitMiddleware');
const { createScanSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/scans', ctrl.list);
router.post('/scans', requireRole('ENGINEER'), rl.scanLimiter, validate(createScanSchema), ctrl.create);
router.get('/scans/:id', ctrl.getOne);
router.post('/scans/:id/cancel', requireRole('ENGINEER'), ctrl.cancel);
router.get('/scans/:id/jobs', ctrl.jobs);
router.get('/scans/:id/logs', ctrl.logs);

module.exports = router;
