'use strict';

const express = require('express');
const ctrl = require('../controllers/findings.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const { findingStatusSchema, findingEventSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/findings', ctrl.list);
router.get('/findings/:id', ctrl.getOne);
router.patch('/findings/:id/status', requireRole('ENGINEER'), validate(findingStatusSchema), ctrl.updateStatus);
router.post('/findings/:id/events', requireRole('ENGINEER'), validate(findingEventSchema), ctrl.addEvent);
router.post('/findings/:id/generate-test', requireRole('ENGINEER'), ctrl.generateTest);
router.post('/findings/:id/generate-patch', requireRole('ENGINEER'), ctrl.generatePatch);

module.exports = router;
