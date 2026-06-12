'use strict';

const express = require('express');
const ctrl = require('../controllers/dataModels.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/projects/:id/models', ctrl.list);
router.get('/projects/:id/models/:modelId', ctrl.getOne);

module.exports = router;
