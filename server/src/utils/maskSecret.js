'use strict';

// Never store or display a full secret. Keep at most the first/last few chars
// so a developer can recognise which value was flagged without leaking it.
function maskSecret(value, { keep = 4 } = {}) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.length <= keep * 2) {
    return '*'.repeat(Math.max(str.length, 4));
  }
  const head = str.slice(0, keep);
  const tail = str.slice(-keep);
  return `${head}${'*'.repeat(Math.min(str.length - keep * 2, 12))}${tail}`;
}

module.exports = { maskSecret };
