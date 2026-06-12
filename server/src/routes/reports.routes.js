'use strict';

const express = require('express');
const ctrl = require('../controllers/reports.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const rl = require('../middleware/rateLimitMiddleware');
const { createReportSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/reports', ctrl.list);
router.post('/reports', requireRole('ENGINEER'), rl.reportLimiter, validate(createReportSchema), ctrl.create);
router.get('/reports/:id/download', ctrl.download);
router.delete('/reports/:id', requireRole('ENGINEER'), ctrl.remove);

module.exports = router;
