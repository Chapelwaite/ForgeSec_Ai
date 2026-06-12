'use strict';

const express = require('express');
const authController = require('../controllers/auth.controller');
const authMiddleware = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateRequest');
const rl = require('../middleware/rateLimitMiddleware');
const { registerSchema, loginSchema, changePasswordSchema } = require('../validators/schemas');

const router = express.Router();

router.post('/auth/register', rl.register, validate(registerSchema), authController.register);
router.post('/auth/login', rl.login, validate(loginSchema), authController.login);
router.get('/auth/me', authMiddleware, authController.me);
router.post('/auth/logout', authMiddleware, authController.logout);
router.post('/auth/change-password', authMiddleware, validate(changePasswordSchema), authController.changePassword);

module.exports = router;
