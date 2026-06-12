'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Resolves the caller's workspace membership and attaches req.workspace + req.membership.
//
// For the first version every user belongs to exactly one workspace (their own),
// so we resolve "the current workspace" from their single membership. We still
// verify membership server-side and NEVER trust a workspaceId from the client.
const workspaceMiddleware = asyncHandler(async (req, res, next) => {
  if (!req.user) throw ApiError.unauthorized('Authentication required');

  // Allow an explicit workspace selector via header, but validate membership.
  const requested = req.headers['x-workspace-id'];

  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: req.user.id },
    include: { workspace: true },
    orderBy: { createdAt: 'asc' },
  });

  if (!memberships.length) throw ApiError.forbidden('No workspace membership found');

  let membership = memberships[0];
  if (requested) {
    const match = memberships.find((m) => m.workspaceId === requested);
    if (!match) throw ApiError.forbidden('You are not a member of that workspace');
    membership = match;
  }

  req.membership = membership;
  req.workspace = membership.workspace;
  req.workspaceId = membership.workspaceId;
  next();
});

module.exports = workspaceMiddleware;
