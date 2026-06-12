'use strict';

const fs = require('fs');
const { createApp } = require('./app');
const { env } = require('./config/env');
const logger = require('./config/logger');

// Make sure storage directories exist before we accept uploads/imports.
for (const dir of [env.storageDir, env.uploadsDir, env.reposDir, env.sandboxesDir, env.reportsDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

const app = createApp();

const server = app.listen(env.port, () => {
  logger.info(`ForgeSec AI API listening on http://localhost:${env.port}`);
  logger.info(`CORS origin: ${env.clientUrl}`);
  if (env.inlineWorker) {
    logger.warn('INLINE_WORKER=true — scan/import/report jobs run in the API process');
  } else {
    logger.info('Queue mode — start the worker with `npm run worker`');
  }
});

function shutdown(signal) {
  logger.info(`${signal} received, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = server;
