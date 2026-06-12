'use strict';

const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const projectImport = require('../services/projectImport.service');
const { enqueueImport } = require('../config/queues');

async function startImport(project, payload) {
  await enqueueImport({ projectId: project.id, ...payload });
}

const importSample = asyncHandler(async (req, res) => {
  const project = await projectImport.createProjectShell({
    workspaceId: req.workspaceId,
    userId: req.user.id,
    name: req.body.name || 'Vulnerable Express Demo',
    description: 'Bundled intentionally-vulnerable sample target for local defensive scanning.',
    sourceType: 'SAMPLE_TARGET',
  });
  await startImport(project, {});
  res.status(201).json({ project });
});

const importZip = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('A .zip file is required (field name: file)');
  const project = await projectImport.createProjectShell({
    workspaceId: req.workspaceId,
    userId: req.user.id,
    name: req.body.name || req.file.originalname.replace(/\.zip$/i, ''),
    description: req.body.description,
    sourceType: 'ZIP_UPLOAD',
  });
  await startImport(project, { zipPath: req.file.path });
  res.status(201).json({ project });
});

const importGithub = asyncHandler(async (req, res) => {
  const { repoUrl, branch, name, token } = req.body;
  // Parse owner/repo for display; the URL is the source of truth.
  const match = repoUrl.match(/github\.com[/:]([^/]+)\/([^/.]+)/i);
  const project = await projectImport.createProjectShell({
    workspaceId: req.workspaceId,
    userId: req.user.id,
    name: name || (match ? `${match[1]}/${match[2]}` : 'GitHub Project'),
    sourceType: 'GITHUB',
    repoUrl,
    githubOwner: match?.[1] || null,
    githubRepo: match?.[2] || null,
    githubBranch: branch || null,
  });
  // The token is used for cloning only and never persisted.
  await startImport(project, { token: token || undefined });
  res.status(201).json({ project });
});

const status = asyncHandler(async (req, res) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.projectId, workspaceId: req.workspaceId },
    select: { id: true, status: true, detectedStack: true, lastImportedAt: true, _count: { select: { files: true } } },
  });
  if (!project) throw ApiError.notFound('Project not found');
  res.json({ project });
});

module.exports = { importSample, importZip, importGithub, status };
