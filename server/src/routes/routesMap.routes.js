'use strict';

const express = require('express');
const ctrl = require('../controllers/routesMap.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/projects/:id/routes', ctrl.list);
router.get('/projects/:id/routes/:routeId', ctrl.getOne);

module.exports = router;
