'use strict';

const express = require('express');
const ctrl = require('../controllers/tests.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const { generateTestsSchema, testStatusSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/projects/:id/tests', ctrl.listForProject);
router.post('/projects/:id/tests/generate', requireRole('ENGINEER'), validate(generateTestsSchema), ctrl.generate);
router.get('/tests/:id', ctrl.getOne);
router.patch('/tests/:id/status', requireRole('ENGINEER'), validate(testStatusSchema), ctrl.updateStatus);

module.exports = router;
