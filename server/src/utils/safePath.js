'use strict';

const path = require('path');

// Resolve `target` strictly inside `root`. Returns the absolute resolved path,
// or throws if the result would escape the root (path traversal / zip-slip).
function safeResolve(root, target) {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, target);
  const rel = path.relative(resolvedRoot, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Unsafe path outside root: ${target}`);
  }
  return resolved;
}

// Boolean variant used while iterating zip entries.
function isInside(root, candidate) {
  const rel = path.relative(path.resolve(root), path.resolve(candidate));
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

module.exports = { safeResolve, isInside };
