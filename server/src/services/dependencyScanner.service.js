'use strict';

const prisma = require('../config/prisma');
const packageJsonScanner = require('../scanners/packageJsonScanner');

// Run dependency heuristics, persist DependencyIssue rows, return RawFindings.
async function run(ctx) {
  const { issues, findings } = packageJsonScanner.scan(ctx);

  await prisma.dependencyIssue.deleteMany({ where: { projectId: ctx.project.id } });
  if (issues.length) {
    await prisma.dependencyIssue.createMany({
      data: issues.map((i) => ({
        workspaceId: ctx.project.workspaceId,
        projectId: ctx.project.id,
        scanId: ctx.scanId,
        packageName: i.packageName,
        installedVersion: i.installedVersion || null,
        issueType: i.issueType,
        severity: i.severity,
        description: i.description,
        remediation: i.remediation,
        evidence: i.evidence || {},
      })),
    });
  }

  return findings;
}

module.exports = { run };
