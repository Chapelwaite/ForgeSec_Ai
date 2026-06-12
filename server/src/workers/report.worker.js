'use strict';

const prisma = require('../config/prisma');
const logger = require('../config/logger');
const reportGenerator = require('../services/reportGenerator.service');

const log = logger.child('report.worker');

// data: { reportId }
async function runReportJob(data) {
  const report = await prisma.report.findUnique({ where: { id: data.reportId } });
  if (!report) throw new Error(`Report ${data.reportId} not found`);
  log.info(`Generating ${report.type} report ${report.id}`);
  return reportGenerator.generate(report);
}

module.exports = { runReportJob };
