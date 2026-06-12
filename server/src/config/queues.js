'use strict';

const { Queue } = require('bullmq');
const { env } = require('./env');
const { getRedisConnection } = require('./redis');
const logger = require('./logger');

const QUEUE_NAMES = {
  scan: 'forgesec-scan',
  import: 'forgesec-import',
  report: 'forgesec-report',
};

let queues = null;

function getQueues() {
  if (env.inlineWorker) return null;
  if (queues) return queues;
  const connection = getRedisConnection();
  queues = {
    scan: new Queue(QUEUE_NAMES.scan, { connection }),
    import: new Queue(QUEUE_NAMES.import, { connection }),
    report: new Queue(QUEUE_NAMES.report, { connection }),
  };
  return queues;
}

// Enqueue helpers. In inline mode we lazily require the processor and run it in
// the API process so the platform still works end-to-end without a worker.
async function enqueue(kind, name, data) {
  if (env.inlineWorker) {
    logger.info(`[inline] running ${kind} job "${name}"`);
    const { runInlineJob } = require('../workers/inlineRunner');
    // Don't block the request; let it run in the background.
    setImmediate(() => {
      runInlineJob(kind, { name, data }).catch((err) =>
        logger.error(`[inline] ${kind} job failed:`, err)
      );
    });
    return { id: `inline-${name}` };
  }
  const q = getQueues()[kind];
  const job = await q.add(name, data, {
    removeOnComplete: 50,
    removeOnFail: 50,
    attempts: 1,
  });
  return { id: job.id };
}

const enqueueScan = (data) => enqueue('scan', `scan:${data.scanId}`, data);
const enqueueImport = (data) => enqueue('import', `import:${data.projectId}`, data);
const enqueueReport = (data) => enqueue('report', `report:${data.reportId}`, data);

module.exports = {
  QUEUE_NAMES,
  getQueues,
  enqueueScan,
  enqueueImport,
  enqueueReport,
};
