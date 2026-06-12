'use strict';

const path = require('path');

const EXT_MAP = {
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.json': 'json',
  '.prisma': 'prisma',
  '.env': 'env',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.md': 'markdown',
  '.html': 'html',
  '.css': 'css',
  '.scss': 'css',
  '.py': 'python',
  '.php': 'php',
  '.go': 'go',
  '.rb': 'ruby',
  '.java': 'java',
  '.sql': 'sql',
  '.sh': 'shell',
  '.dockerfile': 'docker',
};

const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.pdf', '.zip',
  '.gz', '.tar', '.mp4', '.mp3', '.wav', '.woff', '.woff2', '.ttf', '.eot',
  '.exe', '.dll', '.so', '.dylib', '.class', '.jar', '.bin', '.db', '.sqlite',
]);

function detectLanguage(filePath) {
  const base = path.basename(filePath).toLowerCase();
  if (base === 'dockerfile') return 'docker';
  if (base === '.env' || base.startsWith('.env.')) return 'env';
  const ext = path.extname(base);
  return EXT_MAP[ext] || null;
}

function isBinaryFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return BINARY_EXTS.has(ext);
}

module.exports = { detectLanguage, isBinaryFile, EXT_MAP, BINARY_EXTS };
