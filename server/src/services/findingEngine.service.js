'use strict';

const prisma = require('../config/prisma');
const { fingerprint } = require('../utils/fileHash');
const logger = require('../config/logger');

const log = logger.child('findingEngine');

// Statuses that represent a human decision we must not silently overwrite.
const STICKY_STATUSES = new Set(['TRIAGED', 'FIX_IN_PROGRESS', 'FIXED', 'ACCEPTED_RISK', 'FALSE_POSITIVE']);

function buildRouteIndex(routes) {
  const idx = new Map();
  for (const r of routes || []) {
    if (r.routeMapId) idx.set(`${r.method} ${r.path}`, r.routeMapId);
  }
  return idx;
}

function normalize(raw, project, routeIndex) {
  const fp = fingerprint([project.id, ...(raw.fingerprintParts || [raw.category, raw.title, raw.affectedFilePath])]);
  const affectedRouteId = raw.affectedRouteKey ? routeIndex.get(raw.affectedRouteKey) || null : null;
  return {
    workspaceId: project.workspaceId,
    projectId: project.id,
    title: raw.title,
    description: raw.description,
    category: raw.category,
    severity: raw.severity,
    confidence: raw.confidence || 'MEDIUM',
    affectedRouteId,
    affectedFilePath: raw.affectedFilePath || null,
    affectedCodeSnippet: raw.codeSnippet ? String(raw.codeSnippet).slice(0, 4000) : null,
    evidence: raw.evidence || {},
    impact: raw.impact || 'See description.',
    remediation: raw.remediation || 'Review and remediate the issue.',
    owaspMapping: raw.owaspMapping || [],
    asvsMapping: raw.asvsMapping || undefined,
    cwe: raw.cwe || null,
    fingerprint: fp,
  };
}

// Ingest raw findings: upsert by (workspaceId, fingerprint), preserving human
// triage decisions, linking routes, and attaching the current scan.
async function ingest({ project, scanId, rawFindings, routes }) {
  const routeIndex = buildRouteIndex(routes);
  const persisted = [];
  let created = 0;
  let updated = 0;

  for (const raw of rawFindings) {
    const data = normalize(raw, project, routeIndex);
    // eslint-disable-next-line no-await-in-loop
    const existing = await prisma.finding.findUnique({
      where: { workspaceId_fingerprint: { workspaceId: data.workspaceId, fingerprint: data.fingerprint } },
    });

    if (existing) {
      const keepStatus = STICKY_STATUSES.has(existing.status);
      // eslint-disable-next-line no-await-in-loop
      const row = await prisma.finding.update({
        where: { id: existing.id },
        data: {
          scanId,
          severity: data.severity,
          confidence: data.confidence,
          evidence: data.evidence,
          affectedRouteId: data.affectedRouteId,
          affectedCodeSnippet: data.affectedCodeSnippet,
          status: keepStatus ? existing.status : 'OPEN',
        },
      });
      // eslint-disable-next-line no-await-in-loop
      await prisma.findingEvent.create({
        data: {
          workspaceId: data.workspaceId,
          findingId: row.id,
          type: 'reobserved',
          message: `Re-observed in scan ${scanId}`,
          metadata: { detector: raw.detector },
        },
      });
      persisted.push(row);
      updated += 1;
    } else {
      // eslint-disable-next-line no-await-in-loop
      const row = await prisma.finding.create({ data: { ...data, scanId, status: 'OPEN' } });
      // eslint-disable-next-line no-await-in-loop
      await prisma.findingEvent.create({
        data: {
          workspaceId: data.workspaceId,
          findingId: row.id,
          type: 'created',
          message: `Created by ${raw.detector || 'scanner'}`,
          metadata: { detector: raw.detector },
        },
      });
      persisted.push(row);
      created += 1;
    }
  }

  log.info(`Ingested findings for ${project.id}: ${created} new, ${updated} updated`);
  return { findings: persisted, created, updated };
}

module.exports = { ingest, normalize, STICKY_STATUSES };
