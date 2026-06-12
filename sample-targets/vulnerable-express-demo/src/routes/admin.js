'use strict';

const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// INTENTIONAL DEMO ISSUE #2: admin route is missing the role check.
// requireRole('ADMIN') exists in the codebase but is NOT applied here, so any
// authenticated user can list all users.
router.get('/users', requireAuth, async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, fullName: true, role: true },
  });
  res.json(users);
});

module.exports = router;
