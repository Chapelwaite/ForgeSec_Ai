'use strict';

// Standalone verification of the static analysis engine against the bundled
// sample target — runs the pure scanner functions with NO database, proving the
// detectors produce real findings. Run: node scripts/verify-scanners.js
const path = require('path');
const fileIndex = require('../src/services/fileIndex.service');
const { buildMountPrefixMap } = require('../src/services/routeMapper.service');
const { scanExpressRoutes } = require('../src/scanners/jsExpressRouteScanner');
const { scanPrismaModels } = require('../src/scanners/prismaModelScanner');
const sast = require('../src/services/sastScanner.service');
const configScanner = require('../src/scanners/corsConfigScanner');
const headerScanner = require('../src/scanners/securityHeaderScanner');
const authz = require('../src/scanners/authzHeuristicScanner');
const envSecret = require('../src/scanners/envSecretScanner');
const pkg = require('../src/scanners/packageJsonScanner');

const sampleDir = path.resolve(__dirname, '../../sample-targets/vulnerable-express-demo');
const project = { id: 'verify', workspaceId: 'verify', localPath: sampleDir };

const files = fileIndex.loadAnalyzableFiles(project);
console.log(`Loaded ${files.length} analyzable files from sample target`);

// Routes
const prefixMap = buildMountPrefixMap(files);
const routes = [];
for (const f of files) {
  if (f.language !== 'javascript') continue;
  routes.push(...scanExpressRoutes(f.content, f.path, { mountPrefix: prefixMap[f.path] || '' }));
}
console.log(`\nMapped ${routes.length} routes:`);
for (const r of routes) {
  console.log(`  ${r.method} ${r.path}  flags=[${(r.riskFlags || []).join(', ')}]`);
}

// Models
const models = [];
for (const f of files) {
  if (f.language === 'prisma') models.push(...scanPrismaModels(f.content, f.path));
}
console.log(`\nMapped ${models.length} data models:`);
for (const m of models) {
  console.log(`  ${m.name}  sensitive=[${m.sensitiveFields.join(',')}] ownership=[${m.ownershipFields.join(',')}]`);
}

// Findings
const ctx = { files, routes, models, project };
const findings = [];
findings.push(...sast.run(ctx));
findings.push(...configScanner.scan(ctx));
findings.push(...headerScanner.scan(ctx));
findings.push(...authz.scan(ctx));
findings.push(...envSecret.scan(ctx).findings);
findings.push(...pkg.scan(ctx).findings);

const byCat = {};
const bySev = {};
for (const f of findings) {
  byCat[f.category] = (byCat[f.category] || 0) + 1;
  bySev[f.severity] = (bySev[f.severity] || 0) + 1;
}

console.log(`\n==== ${findings.length} findings ====`);
console.log('By severity:', bySev);
console.log('By category:', byCat);
console.log('\nFindings:');
for (const f of findings) {
  console.log(`  [${f.severity}/${f.category}] ${f.title}`);
}

// Assertions: the demo must surface the headline issues.
const titles = findings.map((f) => f.title.toLowerCase()).join(' | ');
const checks = {
  'IDOR / missing ownership': /idor|ownership/.test(titles),
  'admin role missing': /admin/.test(titles),
  'client-supplied userId': /client-supplied/.test(titles),
  'sensitive data exposure': /sensitive|passwordhash|field selection/.test(titles),
  'missing validation': /validation/.test(titles),
  'JWT secret fallback': /jwt/.test(titles),
  'broad CORS': /cors/.test(titles),
  'missing helmet': /helmet/.test(titles),
  'fake demo secret': /secret/.test(titles),
};
console.log('\n==== Headline checks ====');
let ok = true;
for (const [k, v] of Object.entries(checks)) {
  console.log(`  ${v ? 'PASS' : 'FAIL'}  ${k}`);
  if (!v) ok = false;
}
console.log(ok ? '\nALL HEADLINE CHECKS PASSED' : '\nSOME CHECKS FAILED');
process.exit(ok ? 0 : 1);
