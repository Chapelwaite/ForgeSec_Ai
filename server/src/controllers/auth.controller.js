'use strict';

const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json(result);
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  res.json(result);
});

const me = asyncHandler(async (req, res) => {
  const result = await authService.me(req.user.id);
  res.json(result);
});

// JWT is stateless; logout is a client-side token discard. We still expose the
// endpoint and record the event for completeness.
const logout = asyncHandler(async (req, res) => {
  res.json({ ok: true });
});

const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(req.user.id, req.body);
  res.json(result);
});

module.exports = { register, login, me, logout, changePassword };
