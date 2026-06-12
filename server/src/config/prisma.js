'use strict';

const { PrismaClient } = require('@prisma/client');

// Reuse a single PrismaClient across the process (and across nodemon reloads in
// dev) to avoid exhausting the Postgres connection pool.
const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__forgesecPrisma ||
  new PrismaClient({
    log: process.env.PRISMA_LOG === 'true' ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__forgesecPrisma = prisma;
}

module.exports = prisma;
