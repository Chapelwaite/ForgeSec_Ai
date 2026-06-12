'use strict';

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const prisma = require('../config/prisma');
const { env } = require('../config/env');
const logger = require('../config/logger');
const riskScoring = require('./riskScoring.service');
const { buildSarif } = require('./sarif.service');

const log = logger.child('report');

const SAFETY_STATEMENT =
  'ForgeSec AI is a defensive AppSec tool. This report covers static and safe, ' +
  'local dynamic analysis of source code the operator owns or is authorised to test. ' +
  'No exploitation, brute-forcing, or third-party scanning was performed. Findings are ' +
  'heuristic and require developer verification.';

// Gather everything a report needs for a project/scan.
async function gather(project, scan) {
  const scanFilter = scan ? { scanId: scan.id } : {};
  const [findings, routes, models, tests, patches, secrets, deps] = await Promise.all([
    prisma.finding.findMany({
      where: { projectId: project.id },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.routeMap.findMany({ where: { projectId: project.id } }),
    prisma.dataModel.findMany({ where: { projectId: project.id } }),
    prisma.generatedTest.findMany({ where: { projectId: project.id } }),
    prisma.patchSuggestion.findMany({ where: { projectId: project.id } }),
    prisma.secretFinding.findMany({ where: { projectId: project.id } }),
    prisma.dependencyIssue.findMany({ where: { projectId: project.id } }),
  ]);

  const risk = riskScoring.score(findings);
  return { project, scan, findings, routes, models, tests, patches, secrets, deps, risk };
}

function reportFilePath(report, ext) {
  return path.join(env.reportsDir, `${report.id}.${ext}`);
}

// ---- JSON ----
async function generateJson(report, data) {
  const file = reportFilePath(report, 'json');
  const payload = {
    generatedAt: new Date().toISOString(),
    project: { id: data.project.id, name: data.project.name, detectedStack: data.project.detectedStack },
    scan: data.scan ? { id: data.scan.id, type: data.scan.type, riskScore: data.scan.riskScore, summary: data.scan.summary } : null,
    safety: SAFETY_STATEMENT,
    risk: data.risk,
    findings: data.findings,
    routes: data.routes,
    models: data.models,
    secrets: data.secrets,
    dependencyIssues: data.deps,
    generatedTests: data.tests.map((t) => ({ id: t.id, testName: t.testName, framework: t.framework, filePath: t.filePath })),
    patchSuggestions: data.patches.map((p) => ({ id: p.id, title: p.title, filePath: p.filePath, status: p.status })),
  };
  fs.writeFileSync(file, JSON.stringify(payload, null, 2));
  return file;
}

// ---- SARIF ----
async function generateSarif(report, data) {
  const file = reportFilePath(report, 'sarif');
  const sarif = buildSarif({ project: data.project, findings: data.findings });
  fs.writeFileSync(file, JSON.stringify(sarif, null, 2));
  return file;
}

// ---- CSV ----
function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
async function generateCsv(report, data) {
  const file = reportFilePath(report, 'csv');
  const headers = ['id', 'title', 'category', 'severity', 'confidence', 'status', 'affectedFilePath', 'cwe', 'owasp'];
  const lines = [headers.join(',')];
  for (const f of data.findings) {
    lines.push(
      [
        f.id,
        f.title,
        f.category,
        f.severity,
        f.confidence,
        f.status,
        f.affectedFilePath,
        f.cwe,
        (f.owaspMapping || []).map((o) => o.id).join(' '),
      ]
        .map(csvCell)
        .join(',')
    );
  }
  fs.writeFileSync(file, lines.join('\n'));
  return file;
}

// ---- PDF ----
const SEVERITY_COLOR = {
  CRITICAL: '#dc2626',
  HIGH: '#ea580c',
  MEDIUM: '#ca8a04',
  LOW: '#16a34a',
  INFO: '#2563eb',
};

function generatePdf(report, data) {
  const file = reportFilePath(report, 'pdf');
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true });
    const stream = fs.createWriteStream(file);
    doc.pipe(stream);

    const heading = (t) => doc.moveDown(0.6).fontSize(14).fillColor('#0f172a').text(t).moveDown(0.2);
    const body = (t, opts = {}) => doc.fontSize(10).fillColor('#334155').text(t, opts);
    const rule = () => {
      doc.moveDown(0.3);
      doc.strokeColor('#e2e8f0').lineWidth(1).moveTo(doc.x, doc.y).lineTo(545, doc.y).stroke();
      doc.moveDown(0.3);
    };

    // Cover
    doc.fillColor('#06b6d4').fontSize(26).text('ForgeSec AI', { align: 'left' });
    doc.fillColor('#0f172a').fontSize(18).text('Application Security Report');
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('#475569').text(`Project: ${data.project.name}`);
    doc.text(`Generated: ${new Date().toISOString()}`);
    if (data.scan) doc.text(`Scan: #${data.scan.scanNumber || ''} (${data.scan.type})`);
    rule();

    // Safety / scope
    heading('Scope & Safety Statement');
    body(SAFETY_STATEMENT);

    // Risk summary
    heading('Risk Summary');
    doc.fontSize(12).fillColor('#0f172a').text(`Risk score: ${data.risk.riskScore}/100 (${data.risk.riskLabel})`);
    doc.fontSize(10).fillColor('#334155').text(`Weakest area: ${data.risk.weakestArea || 'n/a'}`);
    for (const r of data.risk.weakestAreaReasons || []) body(`• ${r}`);

    // Severity breakdown
    heading('Findings by Severity');
    for (const sev of ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']) {
      const n = data.risk.severityCounts[sev] || 0;
      doc.fontSize(10).fillColor(SEVERITY_COLOR[sev]).text(`${sev}: ${n}`);
    }

    // Category breakdown
    heading('Findings by Category');
    const byCat = {};
    for (const f of data.findings) byCat[f.category] = (byCat[f.category] || 0) + 1;
    for (const [cat, n] of Object.entries(byCat)) body(`${cat}: ${n}`);

    // Top findings
    heading('Critical & High Findings');
    const top = data.findings.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH');
    if (!top.length) body('No critical or high findings.');
    for (const f of top.slice(0, 20)) {
      doc.moveDown(0.3);
      doc.fontSize(11).fillColor(SEVERITY_COLOR[f.severity]).text(`[${f.severity}] ${f.title}`);
      doc.fontSize(9).fillColor('#334155').text(f.description, { width: 495 });
      if (f.affectedFilePath) doc.fontSize(8).fillColor('#64748b').text(`File: ${f.affectedFilePath}`);
      doc.fontSize(9).fillColor('#0f766e').text(`Fix: ${f.remediation}`, { width: 495 });
    }

    // Route map summary
    heading('Route Map Summary');
    body(`${data.routes.length} routes mapped.`);
    const risky = data.routes.filter((r) => (r.riskFlags || []).length);
    body(`${risky.length} routes carry risk flags.`);
    for (const r of risky.slice(0, 15)) {
      doc.fontSize(9).fillColor('#334155').text(`${r.method} ${r.path} — ${(r.riskFlags || []).join(', ')}`);
    }

    // Data model risk
    heading('Data Model Sensitive Fields');
    for (const m of data.models) {
      if ((m.sensitiveFields || []).length) {
        doc.fontSize(9).fillColor('#334155').text(`${m.name}: sensitive [${(m.sensitiveFields || []).join(', ')}]`);
      }
    }
    if (!data.models.some((m) => (m.sensitiveFields || []).length)) body('No sensitive fields detected in data models.');

    // Generated tests
    heading('Generated Regression Tests');
    if (!data.tests.length) body('None generated.');
    for (const t of data.tests) doc.fontSize(9).fillColor('#334155').text(`• ${t.testName} (${t.framework}) → ${t.filePath}`);

    // Patches
    heading('Patch Suggestions');
    if (!data.patches.length) body('None generated.');
    for (const p of data.patches) doc.fontSize(9).fillColor('#334155').text(`• ${p.title} → ${p.filePath}`);

    // Developer checklist
    heading('Developer Fix Checklist');
    const checklist = (data.risk.fixPriority || []).map((p, i) => `${i + 1}. ${p.title}`);
    if (!checklist.length) checklist.push('No prioritised actions — keep monitoring.');
    for (const c of checklist) body(`☐ ${c}`);

    // Footer with page numbers
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i += 1) {
      doc.switchToPage(range.start + i);
      doc.fontSize(8).fillColor('#94a3b8').text(`ForgeSec AI — defensive report — page ${i + 1} of ${range.count}`, 50, 800, {
        align: 'center',
        width: 495,
      });
    }

    doc.end();
    stream.on('finish', () => resolve(file));
    stream.on('error', reject);
  });
}

// Top-level: produce the file for a report row and update its status.
async function generate(report) {
  const project = await prisma.project.findUnique({ where: { id: report.projectId } });
  const scan = report.scanId ? await prisma.scan.findUnique({ where: { id: report.scanId } }) : null;
  const data = await gather(project, scan);

  let filePath;
  try {
    if (report.type === 'PDF') filePath = await generatePdf(report, data);
    else if (report.type === 'JSON') filePath = await generateJson(report, data);
    else if (report.type === 'SARIF') filePath = await generateSarif(report, data);
    else if (report.type === 'CSV') filePath = await generateCsv(report, data);
    else throw new Error(`Unknown report type: ${report.type}`);

    const updated = await prisma.report.update({
      where: { id: report.id },
      data: { status: 'READY', filePath },
    });
    log.info(`Generated ${report.type} report ${report.id}`);
    return updated;
  } catch (err) {
    log.error(`Report ${report.id} failed:`, err.message);
    await prisma.report.update({ where: { id: report.id }, data: { status: 'FAILED' } });
    throw err;
  }
}

module.exports = { generate, gather, SAFETY_STATEMENT };
