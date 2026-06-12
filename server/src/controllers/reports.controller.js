'use strict';

const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { enqueueReport } = require('../config/queues');

const EXT = { PDF: 'pdf', JSON: 'json', SARIF: 'sarif', CSV: 'csv' };
const MIME = {
  PDF: 'application/pdf',
  JSON: 'application/json',
  SARIF: 'application/sarif+json',
  CSV: 'text/csv',
};

const list = asyncHandler(async (req, res) => {
  const where = { workspaceId: req.workspaceId };
  if (req.query.projectId) where.projectId = String(req.query.projectId);
  const reports = await prisma.report.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { project: { select: { id: true, name: true } } },
  });
  res.json({ reports });
});

const create = asyncHandler(async (req, res) => {
  const { projectId, scanId, type } = req.body;
  const project = await prisma.project.findFirst({ where: { id: projectId, workspaceId: req.workspaceId } });
  if (!project) throw ApiError.notFound('Project not found');
  if (scanId) {
    const scan = await prisma.scan.findFirst({ where: { id: scanId, workspaceId: req.workspaceId }, select: { id: true } });
    if (!scan) throw ApiError.notFound('Scan not found');
  }
  const report = await prisma.report.create({
    data: { workspaceId: req.workspaceId, projectId, scanId: scanId || null, type: type || 'PDF', status: 'GENERATING' },
  });
  await enqueueReport({ reportId: report.id });
  await audit.record({ workspaceId: req.workspaceId, userId: req.user.id, action: 'report.create', entityType: 'Report', entityId: report.id, metadata: { type: report.type } });
  res.status(201).json({ report });
});

const download = asyncHandler(async (req, res) => {
  const report = await prisma.report.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!report) throw ApiError.notFound('Report not found');
  if (report.status !== 'READY' || !report.filePath) throw ApiError.badRequest('Report is not ready');
  if (!fs.existsSync(report.filePath)) throw ApiError.notFound('Report file is missing');

  const ext = EXT[report.type] || 'bin';
  res.setHeader('Content-Type', MIME[report.type] || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="forgesec-report-${report.id}.${ext}"`);
  fs.createReadStream(report.filePath).pipe(res);
});

const remove = asyncHandler(async (req, res) => {
  const report = await prisma.report.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!report) throw ApiError.notFound('Report not found');
  if (report.filePath && fs.existsSync(report.filePath)) {
    try {
      fs.rmSync(report.filePath, { force: true });
    } catch {
      /* ignore */
    }
  }
  await prisma.report.delete({ where: { id: report.id } });
  res.json({ ok: true });
});

module.exports = { list, create, download, remove };
