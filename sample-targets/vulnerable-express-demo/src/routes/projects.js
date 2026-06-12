'use strict';

const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GOOD EXAMPLE: this route scopes the lookup to the current user, so it is NOT
// vulnerable. ForgeSec should recognise the ownership evidence and NOT flag it.
router.get('/:id', requireAuth, async (req, res) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.id, userId: req.user.id }, // ownership scope
  });
  if (!project) return res.status(404).json({ message: 'Not found' });
  res.json(project);
});

// INTENTIONAL DEMO ISSUE #3: trusts a client-supplied userId (mass assignment).
// A user can create a project owned by someone else by passing userId in body.
router.post('/', requireAuth, async (req, res) => {
  const project = await prisma.project.create({
    data: {
      id: `proj_${Date.now()}`,
      name: req.body.name,
      userId: req.body.userId, // <-- should be req.user.id; the bug ForgeSec finds.
    },
  });
  res.status(201).json(project);
});

module.exports = router;
