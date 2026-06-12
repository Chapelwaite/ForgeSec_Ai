'use strict';

const { Worker } = require('bullmq');
const { QUEUE_NAMES } = require('./config/queues');
const { getRedisConnection } = require('./config/redis');
const { env } = require('./config/env');
const logger = require('./config/logger');

const { runScanJob } = require('./workers/scan.worker');
const { runImportJob } = require('./workers/import.worker');
const { runReportJob } = require('./workers/report.worker');

if (env.inlineWorker) {
  logger.warn('INLINE_WORKER=true — the standalone worker is not needed; jobs run in the API.');
}

const connection = getRedisConnection();
const concurrency = 2;

const scanWorker = new Worker(
  QUEUE_NAMES.scan,
  async (job) => runScanJob(job.data, job),
  { connection, concurrency }
);

const importWorker = new Worker(
  QUEUE_NAMES.import,
  async (job) => runImportJob(job.data, job),
  { connection, concurrency }
);

const reportWorker = new Worker(
  QUEUE_NAMES.report,
  async (job) => runReportJob(job.data, job),
  { connection, concurrency }
);

for (const [name, worker] of [
  ['scan', scanWorker],
  ['import', importWorker],
  ['report', reportWorker],
]) {
  worker.on('completed', (job) => logger.info(`[${name}] completed ${job.id}`));
  worker.on('failed', (job, err) => logger.error(`[${name}] failed ${job?.id}:`, err?.message));
}

logger.info('ForgeSec AI worker started (scan, import, report queues)');

async function shutdown(signal) {
  logger.info(`${signal} received, closing workers...`);
  await Promise.allSettled([scanWorker.close(), importWorker.close(), reportWorker.close()]);
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
