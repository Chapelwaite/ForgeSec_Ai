'use strict';

const fs = require('fs');
const path = require('path');
const unzipper = require('unzipper');
const simpleGit = require('simple-git');

const prisma = require('../config/prisma');
const { env } = require('../config/env');
const logger = require('../config/logger');
const ApiError = require('../utils/ApiError');
const { slugify } = require('../utils/slugify');
const { safeResolve } = require('../utils/safePath');
const { IGNORED_DIRS } = require('./fileIndex.service');
const fileIndex = require('./fileIndex.service');
const { detectStack } = require('./stackDetector.service');
const audit = require('./audit.service');

const log = logger.child('import');

async function uniqueProjectSlug(workspaceId, name) {
  const base = slugify(name);
  let slug = base;
  let n = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await prisma.project.findUnique({ where: { workspaceId_slug: { workspaceId, slug } } })) {
    n += 1;
    slug = `${base}-${n}`;
  }
  return slug;
}

// Create the Project shell in IMPORTING state. The actual file work happens in
// the import worker (or inline) via runImport().
async function createProjectShell({ workspaceId, userId, name, description, sourceType, repoUrl, githubOwner, githubRepo, githubBranch }) {
  const slug = await uniqueProjectSlug(workspaceId, name);
  const project = await prisma.project.create({
    data: {
      workspaceId,
      name,
      slug,
      description: description || null,
      sourceType,
      repoUrl: repoUrl || null,
      githubOwner: githubOwner || null,
      githubRepo: githubRepo || null,
      githubBranch: githubBranch || null,
      status: 'IMPORTING',
      createdById: userId,
    },
  });
  await audit.record({ workspaceId, userId, action: 'project.import.start', entityType: 'Project', entityId: project.id });
  return project;
}

function projectRepoDir(project) {
  return path.join(env.reposDir, project.id);
}

// --- Source acquisition -----------------------------------------------------

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

async function acquireSample(project) {
  const sampleDir = env.sampleTargetDir;
  if (!fs.existsSync(sampleDir)) {
    throw new Error(`Sample target not found at ${sampleDir}`);
  }
  const dest = projectRepoDir(project);
  fs.rmSync(dest, { recursive: true, force: true });
  copyDirRecursive(sampleDir, dest);
  return dest;
}

async function acquireZip(project, zipPath) {
  const dest = projectRepoDir(project);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });

  const directory = await unzipper.Open.file(zipPath);
  for (const file of directory.files) {
    if (file.type !== 'File') continue;
    // Normalise common single-root zip wrappers (e.g. repo-main/...) later;
    // first guard against zip-slip path traversal.
    let target;
    try {
      target = safeResolve(dest, file.path);
    } catch (err) {
      log.warn(`Skipping unsafe zip entry: ${file.path}`);
      continue;
    }
    if (file.path.split('/').some((seg) => IGNORED_DIRS.has(seg))) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    // eslint-disable-next-line no-await-in-loop
    const content = await file.buffer();
    fs.writeFileSync(target, content);
  }

  // If everything landed under a single top-level folder, flatten it.
  flattenSingleRoot(dest);
  return dest;
}

function flattenSingleRoot(dest) {
  const entries = fs.readdirSync(dest, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'));
  if (entries.length === 1 && entries[0].isDirectory()) {
    const inner = path.join(dest, entries[0].name);
    for (const e of fs.readdirSync(inner)) {
      fs.renameSync(path.join(inner, e), path.join(dest, e));
    }
    fs.rmSync(inner, { recursive: true, force: true });
  }
}

async function acquireGithub(project, { token } = {}) {
  const dest = projectRepoDir(project);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });

  let url = project.repoUrl;
  if (!url) throw new Error('No repository URL provided');
  // Inject token for private repos only in-memory; never persisted.
  if (token && url.startsWith('https://')) {
    url = url.replace('https://', `https://${token}@`);
  }
  const git = simpleGit();
  const args = ['--depth', '1'];
  if (project.githubBranch) args.push('--branch', project.githubBranch);
  await git.clone(url, dest, args);
  // Remove the .git folder — we only need a snapshot, not history.
  fs.rmSync(path.join(dest, '.git'), { recursive: true, force: true });
  return dest;
}

// --- Orchestration ----------------------------------------------------------

// Run the import for an already-created project shell. `payload` carries
// source-specific inputs (zipPath, token).
async function runImport(project, payload = {}) {
  try {
    let localPath;
    if (project.sourceType === 'SAMPLE_TARGET') localPath = await acquireSample(project);
    else if (project.sourceType === 'ZIP_UPLOAD') localPath = await acquireZip(project, payload.zipPath);
    else if (project.sourceType === 'GITHUB') localPath = await acquireGithub(project, payload);
    else throw new Error(`Unsupported source type: ${project.sourceType}`);

    const withPath = { ...project, localPath };
    const indexSummary = await fileIndex.indexProject(withPath);
    const loaded = fileIndex.loadAnalyzableFiles(withPath);
    const detectedStack = detectStack(withPath, loaded);

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: {
        localPath,
        detectedStack,
        status: 'READY',
        lastImportedAt: new Date(),
      },
    });

    await audit.record({
      workspaceId: project.workspaceId,
      action: 'project.import.complete',
      entityType: 'Project',
      entityId: project.id,
      metadata: { fileCount: indexSummary.fileCount, detectedStack },
    });

    // Clean up uploaded zip once extracted.
    if (payload.zipPath && fs.existsSync(payload.zipPath)) {
      fs.rmSync(payload.zipPath, { force: true });
    }

    log.info(`Imported project ${project.id} (${indexSummary.fileCount} files)`);
    return updated;
  } catch (err) {
    log.error(`Import failed for ${project.id}:`, err.message);
    await prisma.project.update({
      where: { id: project.id },
      data: { status: 'FAILED', detectedStack: { error: err.message } },
    });
    throw err;
  }
}

module.exports = {
  createProjectShell,
  runImport,
  projectRepoDir,
};
