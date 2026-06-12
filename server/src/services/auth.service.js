'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { hashPassword, comparePassword } = require('../utils/hash');
const { generateToken } = require('../utils/generateToken');
const { slugify } = require('../utils/slugify');
const audit = require('./audit.service');

function publicUser(user) {
  return { id: user.id, fullName: user.fullName, email: user.email, createdAt: user.createdAt };
}

async function uniqueWorkspaceSlug(name) {
  const base = slugify(name);
  let slug = base;
  let n = 1;
  // Loop until we find an unused slug. Bounded; collisions are rare.
  // eslint-disable-next-line no-await-in-loop
  while (await prisma.workspace.findUnique({ where: { slug } })) {
    n += 1;
    slug = `${base}-${n}`;
  }
  return slug;
}

// Register a user, create their workspace, add them as OWNER, seed settings.
async function register({ fullName, workspaceName, email, password }) {
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) throw ApiError.conflict('An account with that email already exists');

  const passwordHash = await hashPassword(password);
  const slug = await uniqueWorkspaceSlug(workspaceName);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { fullName, email: email.toLowerCase(), passwordHash },
    });
    const workspace = await tx.workspace.create({ data: { name: workspaceName, slug } });
    const membership = await tx.workspaceMember.create({
      data: { workspaceId: workspace.id, userId: user.id, role: 'OWNER' },
    });
    await tx.workspaceSetting.create({ data: { workspaceId: workspace.id } });
    return { user, workspace, membership };
  });

  await audit.record({
    workspaceId: result.workspace.id,
    userId: result.user.id,
    action: 'auth.register',
    entityType: 'User',
    entityId: result.user.id,
  });

  const token = generateToken({ sub: result.user.id, email: result.user.email });
  return {
    token,
    user: publicUser(result.user),
    workspace: { id: result.workspace.id, name: result.workspace.name, slug: result.workspace.slug },
    role: result.membership.role,
  };
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) throw ApiError.unauthorized('Invalid email or password');
  const ok = await comparePassword(password, user.passwordHash);
  if (!ok) throw ApiError.unauthorized('Invalid email or password');

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
    include: { workspace: true },
    orderBy: { createdAt: 'asc' },
  });
  if (!membership) throw ApiError.forbidden('No workspace membership found');

  await audit.record({
    workspaceId: membership.workspaceId,
    userId: user.id,
    action: 'auth.login',
    entityType: 'User',
    entityId: user.id,
  });

  const token = generateToken({ sub: user.id, email: user.email });
  return {
    token,
    user: publicUser(user),
    workspace: {
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
    },
    role: membership.role,
  };
}

async function me(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  const membership = await prisma.workspaceMember.findFirst({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: 'asc' },
  });
  return {
    user: publicUser(user),
    workspace: membership
      ? { id: membership.workspace.id, name: membership.workspace.name, slug: membership.workspace.slug }
      : null,
    role: membership?.role || null,
  };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.notFound('User not found');
  const ok = await comparePassword(currentPassword, user.passwordHash);
  if (!ok) throw ApiError.badRequest('Current password is incorrect');
  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  return { ok: true };
}

module.exports = { register, login, me, changePassword, publicUser };
