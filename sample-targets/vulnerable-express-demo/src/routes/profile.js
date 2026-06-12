'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// INTENTIONAL DEMO ISSUE #4: no input validation.
// The handler consumes req.body fields directly with no schema/allow-list.
router.post('/', requireAuth, async (req, res) => {
  // Uses req.body directly with no validation <-- the bug ForgeSec finds.
  const profile = {
    fullName: req.body.fullName,
    bio: req.body.bio,
    website: req.body.website,
  };
  res.json({ ok: true, profile });
});

module.exports = router;
