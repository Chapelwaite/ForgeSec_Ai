'use strict';

const express = require('express');
const ctrl = require('../controllers/imports.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const { zipUpload } = require('../middleware/uploadMiddleware');
const rl = require('../middleware/rateLimitMiddleware');
const { importSampleSchema, importGithubSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.post('/imports/sample', requireRole('ENGINEER'), rl.importLimiter, validate(importSampleSchema), ctrl.importSample);
router.post('/imports/zip', requireRole('ENGINEER'), rl.importLimiter, zipUpload, ctrl.importZip);
router.post('/imports/github', requireRole('ENGINEER'), rl.importLimiter, validate(importGithubSchema), ctrl.importGithub);
router.get('/imports/:projectId/status', ctrl.status);

module.exports = router;
