'use strict';

const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// INTENTIONAL DEMO ISSUE #1: missing ownership check (IDOR).
// The invoice is looked up by id ONLY, so any authenticated user can read any
// invoice by changing the id in the URL.
router.get('/:id', requireAuth, async (req, res) => {
  const invoice = await prisma.invoice.findUnique({ where: { id: req.params.id } });
  if (!invoice) return res.status(404).json({ message: 'Not found' });
  // The lookup is by id ONLY and never confirms the caller owns this record,
  // so any logged-in account can read any invoice  <-- the bug ForgeSec finds.
  res.json(invoice);
});

module.exports = router;
