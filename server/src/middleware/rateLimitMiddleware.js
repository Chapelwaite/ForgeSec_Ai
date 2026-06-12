'use strict';

const rateLimit = require('express-rate-limit');

const standardJson = (req, res) =>
  res.status(429).json({ message: 'Too many requests, please slow down', errors: [] });

// Key per-user when authenticated, else per-IP.
const userKey = (req) => req.user?.id || req.ip;

const general = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: standardJson,
});

const login = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: standardJson,
});

const register = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: standardJson,
});

const importLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: userKey,
  standardHeaders: true,
  legacyHeaders: false,
  handler: standardJson,
});

const scanLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator: userKey,
  standardHeaders: true,
  legacyHeaders: false,
  handler: standardJson,
});

const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator: userKey,
  standardHeaders: true,
  legacyHeaders: false,
  handler: standardJson,
});

module.exports = {
  general,
  login,
  register,
  importLimiter,
  scanLimiter,
  reportLimiter,
};
