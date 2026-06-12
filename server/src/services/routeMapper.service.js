'use strict';

const path = require('path');
const prisma = require('../config/prisma');
const { scanExpressRoutes, joinPaths } = require('../scanners/jsExpressRouteScanner');
const { parseJs, walk, calleeName, memberName } = require('../scanners/astUtils');

// Resolve a require('./x') argument from a source file to a candidate relative
// path within the project file set.
function resolveRequire(fromRel, requireArg, fileSet) {
  if (!requireArg.startsWith('.')) return null; // external package
  const fromDir = path.posix.dirname(fromRel);
  const base = path.posix.normalize(path.posix.join(fromDir, requireArg));
  const candidates = [base, `${base}.js`, `${base}.ts`, `${base}/index.js`, `${base}/index.ts`];
  return candidates.find((c) => fileSet.has(c)) || null;
}

// Build a map of routeFileRelPath -> mountPrefix by reading app-level files that
// require route modules and mount them with app.use('/prefix', routerVar).
function buildMountPrefixMap(files) {
  const fileSet = new Set(files.map((f) => f.path));
  const prefixMap = {};

  for (const file of files) {
    if (file.language !== 'javascript' && file.language !== 'typescript') continue;
    const ast = parseJs(file.content);
    if (!ast) continue;

    // varName -> resolved route file
    const requires = {};
    walk.simple(ast, {
      VariableDeclarator(node) {
        if (
          node.init &&
          node.init.type === 'CallExpression' &&
          calleeName(node.init) === 'require' &&
          node.init.arguments[0]?.type === 'Literal' &&
          node.id.type === 'Identifier'
        ) {
          const resolved = resolveRequire(file.path, node.init.arguments[0].value, fileSet);
          if (resolved) requires[node.id.name] = resolved;
        }
      },
    });

    walk.simple(ast, {
      CallExpression(node) {
        const name = calleeName(node);
        if (!name || !/\.use$/.test(name)) return;
        const [first, second] = node.arguments;
        if (first?.type === 'Literal' && typeof first.value === 'string' && second) {
          const routerVar = memberName(second);
          const targetFile = requires[routerVar];
          if (targetFile) {
            // Compose with any existing prefix for nested mounts.
            prefixMap[targetFile] = joinPaths(prefixMap[targetFile] || '', first.value);
          }
        }
      },
    });
  }
  return prefixMap;
}

// Scan all files, returning enriched route records (kept in-memory, with
// handlerSource) and persisting trimmed RouteMap rows.
async function mapRoutes({ project, scanId, files }) {
  const prefixMap = buildMountPrefixMap(files);
  const allRoutes = [];

  for (const file of files) {
    if (file.language !== 'javascript' && file.language !== 'typescript') continue;
    if (!/\.(get|post|put|patch|delete|all)\s*\(/.test(file.content) && !/router|app\./.test(file.content))
      continue;
    const mountPrefix = prefixMap[file.path] || '';
    const routes = scanExpressRoutes(file.content, file.path, { mountPrefix });
    allRoutes.push(...routes);
  }

  // Deduplicate by method+path (keep the one with the richest evidence).
  const byKey = new Map();
  for (const r of allRoutes) {
    const key = `${r.method} ${r.path}`;
    const existing = byKey.get(key);
    if (!existing || (r.handlerSource || '').length > (existing.handlerSource || '').length) {
      byKey.set(key, r);
    }
  }
  const routes = [...byKey.values()];

  // Persist RouteMap rows (replace previous map for this project).
  await prisma.routeMap.deleteMany({ where: { projectId: project.id } });
  const created = [];
  for (const r of routes) {
    // eslint-disable-next-line no-await-in-loop
    const row = await prisma.routeMap.create({
      data: {
        workspaceId: project.workspaceId,
        projectId: project.id,
        method: r.method,
        path: r.path,
        filePath: r.filePath,
        handlerName: r.handlerName,
        controllerName: r.controllerName,
        middleware: r.middleware || [],
        authEvidence: r.authEvidence || {},
        roleEvidence: r.roleEvidence || {},
        ownershipEvidence: r.ownershipEvidence || {},
        riskFlags: r.riskFlags || [],
      },
    });
    created.push(row);
    r.routeMapId = row.id; // link back for findings
  }

  return routes; // in-memory enriched records (with handlerSource + routeMapId)
}

module.exports = { mapRoutes, buildMountPrefixMap };
