'use strict';

const express = require('express');
const cors = require('cors');
const { requireAuth } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const invoicesRoutes = require('./routes/invoices');
const projectsRoutes = require('./routes/projects');
const usersRoutes = require('./routes/users');
const adminRoutes = require('./routes/admin');
const profileRoutes = require('./routes/profile');

const app = express();

// INTENTIONAL DEMO ISSUE #8 (config): wide-open CORS with credentials, and no
// Helmet security headers. ForgeSec should flag both.
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

// Liveness probe used by ForgeSec's sandbox runner.
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// GET /api/me — requires auth (a correct, safe route).
app.get('/api/me', requireAuth, (req, res) => {
  res.json({ id: req.user.id, role: req.user.role, email: req.user.email });
});

app.use('/api/auth', authRoutes);
app.use('/api/invoices', invoicesRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/profile', profileRoutes);

module.exports = app;
