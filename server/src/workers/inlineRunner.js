'use strict';

const logger = require('../config/logger');
const { runScanJob } = require('./scan.worker');
const { runImportJob } = require('./import.worker');
const { runReportJob } = require('./report.worker');

const log = logger.child('inline');

// Dispatch a job inline (used when INLINE_WORKER=true and no BullMQ worker runs).
async function runInlineJob(kind, { name, data }) {
  log.info(`inline ${kind} job: ${name}`);
  if (kind === 'scan') return runScanJob(data);
  if (kind === 'import') return runImportJob(data);
  if (kind === 'report') return runReportJob(data);
  throw new Error(`Unknown inline job kind: ${kind}`);
}

module.exports = { runInlineJob };
