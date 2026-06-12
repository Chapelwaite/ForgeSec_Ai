'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken } = require('../utils/generateToken');

// Verifies the JWT, loads the user, and attaches req.user. Does NOT resolve the
// workspace — that's workspaceMiddleware's job so route order is explicit.
const authMiddleware = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw ApiError.unauthorized('Authentication required');

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired token');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, fullName: true, email: true, createdAt: true },
  });
  if (!user) throw ApiError.unauthorized('Account no longer exists');

  req.user = user;
  req.auth = payload;
  next();
});

module.exports = authMiddleware;
