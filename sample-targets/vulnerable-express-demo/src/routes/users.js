'use strict';

const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// INTENTIONAL DEMO ISSUE #5: the response leaks passwordHash.
// The full user record (including passwordHash) is returned to the client.
router.get('/:id', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) return res.status(404).json({ message: 'Not found' });
  // Returning the full record exposes passwordHash <-- the bug ForgeSec finds.
  res.json(user);
});

module.exports = router;
