'use strict';

const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');

// Aggregate workspace-wide stats for the dashboard.
const overview = asyncHandler(async (req, res) => {
  const workspaceId = req.workspaceId;

  const [totalProjects, completedScans, openFindings, sevGroups, catGroups, latestScans, recentFindings, recentScans] =
    await Promise.all([
      prisma.project.count({ where: { workspaceId, status: { not: 'ARCHIVED' } } }),
      prisma.scan.count({ where: { workspaceId, status: 'COMPLETED' } }),
      prisma.finding.count({ where: { workspaceId, status: { notIn: ['FIXED', 'FALSE_POSITIVE'] } } }),
      prisma.finding.groupBy({
        by: ['severity'],
        where: { workspaceId, status: { notIn: ['FIXED', 'FALSE_POSITIVE'] } },
        _count: true,
      }),
      prisma.finding.groupBy({
        by: ['category'],
        where: { workspaceId, status: { notIn: ['FIXED', 'FALSE_POSITIVE'] } },
        _count: true,
      }),
      prisma.scan.findMany({
        where: { workspaceId, status: 'COMPLETED' },
        orderBy: { finishedAt: 'desc' },
        take: 10,
        select: { id: true, riskScore: true, weakestArea: true, finishedAt: true, type: true, project: { select: { name: true } } },
      }),
      prisma.finding.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { project: { select: { id: true, name: true } } },
      }),
      prisma.scan.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { project: { select: { id: true, name: true } } },
      }),
    ]);

  const severityCounts = Object.fromEntries(sevGroups.map((g) => [g.severity, g._count]));
  const categoryCounts = Object.fromEntries(catGroups.map((g) => [g.category, g._count]));

  const scoredScans = latestScans.filter((s) => typeof s.riskScore === 'number');
  const averageRiskScore = scoredScans.length
    ? Math.round(scoredScans.reduce((a, s) => a + s.riskScore, 0) / scoredScans.length)
    : 0;

  // Weakest area across the workspace = highest-count category.
  let weakestArea = null;
  let max = -1;
  for (const [cat, n] of Object.entries(categoryCounts)) {
    if (n > max) {
      max = n;
      weakestArea = cat;
    }
  }

  // Scan trend: risk score over the most recent completed scans (oldest→newest).
  const scanTrend = [...latestScans]
    .reverse()
    .map((s) => ({ id: s.id, riskScore: s.riskScore, finishedAt: s.finishedAt, project: s.project?.name }));

  res.json({
    stats: {
      totalProjects,
      completedScans,
      openFindings,
      critical: severityCounts.CRITICAL || 0,
      high: severityCounts.HIGH || 0,
      medium: severityCounts.MEDIUM || 0,
      low: severityCounts.LOW || 0,
      info: severityCounts.INFO || 0,
      averageRiskScore,
      weakestArea,
    },
    severityCounts,
    categoryCounts,
    scanTrend,
    recentFindings,
    recentScans,
  });
});

module.exports = { overview };
