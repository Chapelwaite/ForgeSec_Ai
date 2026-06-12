'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const testGenerator = require('../services/testGenerator.service');

const listForProject = asyncHandler(async (req, res) => {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId }, select: { id: true } });
  if (!project) throw ApiError.notFound('Project not found');
  const tests = await prisma.generatedTest.findMany({
    where: { projectId: req.params.id, workspaceId: req.workspaceId },
    orderBy: { createdAt: 'desc' },
    include: { finding: { select: { id: true, title: true, severity: true } } },
  });
  res.json({ tests });
});

const getOne = asyncHandler(async (req, res) => {
  const test = await prisma.generatedTest.findFirst({
    where: { id: req.params.id, workspaceId: req.workspaceId },
    include: { finding: { select: { id: true, title: true } } },
  });
  if (!test) throw ApiError.notFound('Test not found');
  res.json({ test });
});

// Generate tests for a project. If findingId is provided, target that finding;
// otherwise generate for the top open findings.
const generate = asyncHandler(async (req, res) => {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!project) throw ApiError.notFound('Project not found');

  const { findingId, type } = req.body;
  let findings;
  if (findingId) {
    const f = await prisma.finding.findFirst({ where: { id: findingId, workspaceId: req.workspaceId } });
    if (!f) throw ApiError.notFound('Finding not found');
    findings = [f];
  } else {
    const categoryFilter =
      type === 'AUTHORIZATION'
        ? ['ACCESS_CONTROL', 'BUSINESS_LOGIC']
        : type === 'VALIDATION'
        ? ['INPUT_VALIDATION']
        : type === 'SENSITIVE_RESPONSE'
        ? ['DATA_EXPOSURE']
        : ['ACCESS_CONTROL', 'DATA_EXPOSURE', 'BUSINESS_LOGIC', 'AUTHENTICATION', 'INPUT_VALIDATION'];
    findings = await prisma.finding.findMany({
      where: { projectId: project.id, workspaceId: req.workspaceId, category: { in: categoryFilter } },
      orderBy: { severity: 'desc' },
      take: 8,
    });
  }

  const created = [];
  for (const f of findings) {
    // eslint-disable-next-line no-await-in-loop
    created.push(await testGenerator.generateForFinding(f, project, f.scanId));
  }
  res.status(201).json({ tests: created });
});

const updateStatus = asyncHandler(async (req, res) => {
  const test = await prisma.generatedTest.findFirst({ where: { id: req.params.id, workspaceId: req.workspaceId } });
  if (!test) throw ApiError.notFound('Test not found');
  const updated = await prisma.generatedTest.update({ where: { id: test.id }, data: { status: req.body.status } });
  res.json({ test: updated });
});

module.exports = { listForProject, getOne, generate, updateStatus };
