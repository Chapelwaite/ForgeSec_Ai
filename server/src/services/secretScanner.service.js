'use strict';

const prisma = require('../config/prisma');
const envSecretScanner = require('../scanners/envSecretScanner');

// Run the secret scanner, persist SecretFinding rows (deduped), and return the
// normalised RawFindings for the finding engine.
async function run(ctx) {
  const { secrets, findings } = envSecretScanner.scan(ctx);

  // Persist secret findings (replace previous for this project to stay idempotent).
  await prisma.secretFinding.deleteMany({ where: { projectId: ctx.project.id } });
  const seen = new Set();
  const rows = [];
  for (const s of secrets) {
    const key = `${s.filePath}:${s.lineNumber}:${s.secretType}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      workspaceId: ctx.project.workspaceId,
      projectId: ctx.project.id,
      scanId: ctx.scanId,
      filePath: s.filePath,
      secretType: s.secretType,
      maskedValue: s.maskedValue,
      lineNumber: s.lineNumber || null,
      severity: s.severity,
    });
  }
  if (rows.length) await prisma.secretFinding.createMany({ data: rows });

  return findings;
}

module.exports = { run };
