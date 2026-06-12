'use strict';

// Seed the sample target with deterministic ids so ForgeSec's safe authz tests
// know exactly which records to probe (inv_a belongs to user_a, etc.).
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  const users = [
    { id: 'admin', email: 'admin@demo.local', fullName: 'Demo Admin', role: 'ADMIN', passwordHash },
    { id: 'user_a', email: 'user_a@demo.local', fullName: 'User A', role: 'USER', passwordHash },
    { id: 'user_b', email: 'user_b@demo.local', fullName: 'User B', role: 'USER', passwordHash },
  ];
  for (const u of users) {
    await prisma.user.upsert({ where: { id: u.id }, update: u, create: u });
  }

  const invoices = [
    { id: 'inv_a', amount: 4200, userId: 'user_a' },
    { id: 'inv_b', amount: 8800, userId: 'user_b' },
  ];
  for (const inv of invoices) {
    await prisma.invoice.upsert({ where: { id: inv.id }, update: inv, create: inv });
  }

  const projects = [
    { id: 'proj_a', name: "User A's Project", userId: 'user_a' },
    { id: 'proj_b', name: "User B's Project", userId: 'user_b' },
  ];
  for (const p of projects) {
    await prisma.project.upsert({ where: { id: p.id }, update: p, create: p });
  }

  console.log('Sample target seeded: admin, user_a, user_b (+ invoices/projects)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
