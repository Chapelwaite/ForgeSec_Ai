'use strict';

// Minimal unified-diff generator. Not a full Myers diff — it emits a single
// hunk replacing the "before" block with the "after" block, which is exactly
// what our patch suggestions need (small, contiguous edits with context).
function createUnifiedDiff(filePath, before, after) {
  const beforeLines = String(before ?? '').split('\n');
  const afterLines = String(after ?? '').split('\n');

  const header = [`--- a/${filePath}`, `+++ b/${filePath}`];

  // Trim shared prefix/suffix to keep the hunk tight.
  let start = 0;
  while (
    start < beforeLines.length &&
    start < afterLines.length &&
    beforeLines[start] === afterLines[start]
  ) {
    start += 1;
  }
  let endB = beforeLines.length - 1;
  let endA = afterLines.length - 1;
  while (
    endB >= start &&
    endA >= start &&
    beforeLines[endB] === afterLines[endA]
  ) {
    endB -= 1;
    endA -= 1;
  }

  const context = 2;
  const ctxStart = Math.max(0, start - context);
  const removed = beforeLines.slice(start, endB + 1);
  const added = afterLines.slice(start, endA + 1);
  const leadCtx = beforeLines.slice(ctxStart, start);
  const trailCtx = beforeLines.slice(endB + 1, Math.min(beforeLines.length, endB + 1 + context));

  const oldCount = leadCtx.length + removed.length + trailCtx.length;
  const newCount = leadCtx.length + added.length + trailCtx.length;
  const hunkHeader = `@@ -${ctxStart + 1},${oldCount} +${ctxStart + 1},${newCount} @@`;

  const body = [
    ...leadCtx.map((l) => ` ${l}`),
    ...removed.map((l) => `-${l}`),
    ...added.map((l) => `+${l}`),
    ...trailCtx.map((l) => ` ${l}`),
  ];

  return [...header, hunkHeader, ...body].join('\n');
}

module.exports = { createUnifiedDiff };
