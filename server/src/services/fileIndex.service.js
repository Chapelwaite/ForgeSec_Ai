'use strict';

const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');
const { detectLanguage, isBinaryFile } = require('../utils/detectLanguage');
const { hashContent } = require('../utils/fileHash');

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  'vendor',
  '.cache',
  '.turbo',
  'tmp',
]);

// Files we want to actually read the content of for analysis.
const ANALYZABLE_LANGS = new Set([
  'javascript',
  'typescript',
  'json',
  'prisma',
  'env',
  'yaml',
  'markdown',
  'docker',
]);

const MAX_CONTENT_BYTES = 512 * 1024; // 512KB cap per file for analysis

// Recursively walk a directory, yielding { absPath, relPath, sizeBytes }.
function walk(rootDir) {
  const out = [];
  const stack = [rootDir];
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        stack.push(path.join(dir, entry.name));
      } else if (entry.isFile()) {
        const absPath = path.join(dir, entry.name);
        let sizeBytes = 0;
        try {
          sizeBytes = fs.statSync(absPath).size;
        } catch {
          continue;
        }
        out.push({ absPath, relPath: path.relative(rootDir, absPath).split(path.sep).join('/'), sizeBytes });
      }
    }
  }
  return out;
}

// Index a project's local files into ProjectFile rows. Returns a summary.
async function indexProject(project) {
  const rootDir = project.localPath;
  if (!rootDir || !fs.existsSync(rootDir)) {
    throw new Error(`Project localPath does not exist: ${rootDir}`);
  }

  const files = walk(rootDir);
  // Clear previous index for idempotent re-imports.
  await prisma.projectFile.deleteMany({ where: { projectId: project.id } });

  const rows = [];
  for (const f of files) {
    const language = detectLanguage(f.relPath);
    const binary = isBinaryFile(f.relPath);
    let hash = '';
    if (!binary && f.sizeBytes <= MAX_CONTENT_BYTES) {
      try {
        hash = hashContent(fs.readFileSync(f.absPath, 'utf8'));
      } catch {
        hash = '';
      }
    }
    rows.push({
      workspaceId: project.workspaceId,
      projectId: project.id,
      path: f.relPath,
      language: language || null,
      sizeBytes: f.sizeBytes,
      hash,
      isAnalyzed: false,
    });
  }

  if (rows.length) {
    await prisma.projectFile.createMany({ data: rows });
  }

  const byLanguage = {};
  for (const r of rows) {
    const key = r.language || 'other';
    byLanguage[key] = (byLanguage[key] || 0) + 1;
  }

  return { fileCount: rows.length, byLanguage };
}

// Load analyzable files (with content) from disk for a scan context.
function loadAnalyzableFiles(project) {
  const rootDir = project.localPath;
  if (!rootDir || !fs.existsSync(rootDir)) return [];
  const files = walk(rootDir);
  const out = [];
  for (const f of files) {
    const language = detectLanguage(f.relPath);
    if (!language || !ANALYZABLE_LANGS.has(language)) continue;
    if (isBinaryFile(f.relPath) || f.sizeBytes > MAX_CONTENT_BYTES) continue;
    let content = '';
    try {
      content = fs.readFileSync(f.absPath, 'utf8');
    } catch {
      continue;
    }
    out.push({ path: f.relPath, absPath: f.absPath, language, sizeBytes: f.sizeBytes, content });
  }
  return out;
}

module.exports = { indexProject, loadAnalyzableFiles, walk, IGNORED_DIRS, ANALYZABLE_LANGS };
