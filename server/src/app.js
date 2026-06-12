'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { env } = require('./config/env');
const logger = require('./config/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const rateLimiters = require('./middleware/rateLimitMiddleware');

// Routers (each declares its own /api-relative paths)
const authRoutes = require('./routes/auth.routes');
const workspaceRoutes = require('./routes/workspace.routes');
const projectsRoutes = require('./routes/projects.routes');
const importsRoutes = require('./routes/imports.routes');
const scansRoutes = require('./routes/scans.routes');
const findingsRoutes = require('./routes/findings.routes');
const routesMapRoutes = require('./routes/routesMap.routes');
const dataModelsRoutes = require('./routes/dataModels.routes');
const testsRoutes = require('./routes/tests.routes');
const patchesRoutes = require('./routes/patches.routes');
const reportsRoutes = require('./routes/reports.routes');
const settingsRoutes = require('./routes/settings.routes');
const auditRoutes = require('./routes/audit.routes');
const { openapiSpec } = require('./docs/openapi');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  if (!env.isProd) app.use(morgan('dev'));

  // Liveness / readiness
  app.get('/api/health', (req, res) =>
    res.json({ status: 'ok', service: 'forgesec-ai', time: new Date().toISOString() })
  );
  app.get('/api/docs/openapi.json', (req, res) => res.json(openapiSpec));

  // General rate limit across the API surface
  app.use('/api', rateLimiters.general);

  // Mount feature routers
  app.use('/api', authRoutes);
  app.use('/api', workspaceRoutes);
  app.use('/api', projectsRoutes);
  app.use('/api', importsRoutes);
  app.use('/api', scansRoutes);
  app.use('/api', findingsRoutes);
  app.use('/api', routesMapRoutes);
  app.use('/api', dataModelsRoutes);
  app.use('/api', testsRoutes);
  app.use('/api', patchesRoutes);
  app.use('/api', reportsRoutes);
  app.use('/api', settingsRoutes);
  app.use('/api', auditRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  logger.debug('Express app initialised');
  return app;
}

module.exports = { createApp };
