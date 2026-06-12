'use strict';

const prisma = require('../config/prisma');
const logger = require('../config/logger');

// Append an audit-log entry. Never throws into the caller's path — auditing
// should not break the action it records.
async function record({ workspaceId, userId = null, action, entityType = null, entityId = null, metadata = null }) {
  try {
    return await prisma.auditLog.create({
      data: { workspaceId, userId, action, entityType, entityId, metadata: metadata || undefined },
    });
  } catch (err) {
    logger.warn('audit.record failed:', err.message);
    return null;
  }
}

async function list(workspaceId, { skip = 0, take = 50 } = {}) {
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      include: { user: { select: { id: true, fullName: true, email: true } } },
    }),
    prisma.auditLog.count({ where: { workspaceId } }),
  ]);
  return { items, total };
}

module.exports = { record, list };
