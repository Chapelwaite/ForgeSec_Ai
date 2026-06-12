'use strict';

function slugify(input, { maxLength = 60 } = {}) {
  const base = String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength);
  return base || 'item';
}

// Append a short random-ish suffix derived from a counter/seed so slugs stay
// unique without relying on Math.random (kept deterministic for testability).
function uniqueSlug(input, suffix) {
  const base = slugify(input);
  return suffix ? `${base}-${suffix}` : base;
}

module.exports = { slugify, uniqueSlug };
