'use strict';

const crypto = require('crypto');

function hashContent(content) {
  return crypto.createHash('sha256').update(content || '').digest('hex');
}

function shortHash(content) {
  return hashContent(content).slice(0, 12);
}

// Stable fingerprint for findings: deterministic hash of identifying parts.
function fingerprint(parts) {
  const joined = (Array.isArray(parts) ? parts : [parts])
    .map((p) => (p === undefined || p === null ? '' : String(p)))
    .join('::');
  return crypto.createHash('sha1').update(joined).digest('hex');
}

module.exports = { hashContent, shortHash, fingerprint };
