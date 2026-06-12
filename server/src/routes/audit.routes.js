'use strict';

const express = require('express');
const ctrl = require('../controllers/audit.controller');
const authMiddleware = require('../middleware/authMiddleware');
const workspaceMiddleware = require('../middleware/workspaceMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const router = express.Router();
router.use(authMiddleware, workspaceMiddleware);

router.get('/audit', requireRole('ADMIN'), ctrl.list);

module.exports = router;
