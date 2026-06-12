'use strict';

const express = require('express');
const ctrl = require('../controllers/projects.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateRequest');
const { createProjectSchema, updateProjectSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/projects', ctrl.list);
router.post('/projects', requireRole('ENGINEER'), validate(createProjectSchema), ctrl.create);
router.get('/projects/:id', ctrl.getOne);
router.put('/projects/:id', requireRole('ENGINEER'), validate(updateProjectSchema), ctrl.update);
router.post('/projects/:id/archive', requireRole('ADMIN'), ctrl.archive);
router.delete('/projects/:id', requireRole(['OWNER']), ctrl.remove);

module.exports = router;
