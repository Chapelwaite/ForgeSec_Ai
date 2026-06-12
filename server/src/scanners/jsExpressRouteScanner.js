'use strict';

const {
  parseJs,
  walk,
  lineFromIndex,
  calleeName,
  memberName,
  handlerName,
} = require('./astUtils');
const {
  AUTH_MIDDLEWARE,
  ROLE_MIDDLEWARE,
  OWNERSHIP_HINTS,
  SENSITIVE_FIELDS,
  ADMIN_PATH_RE,
  MUTATION_METHODS,
  includesAny,
} = require('./securityVocab');

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'all'];

function joinPaths(prefix, p) {
  const a = (prefix || '').replace(/\/+$/, '');
  const b = (p || '').replace(/^\/+/, '');
  if (!a) return '/' + b;
  if (!b) return a;
  return `${a}/${b}`.replace(/\/{2,}/g, '/');
}

// Pull the middleware identifier names and the handler from a route call's args
// (everything between the path string and the final handler are middleware).
function extractMiddlewareAndHandler(args) {
  const middleware = [];
  let handlerNode = null;
  for (let i = 1; i < args.length; i += 1) {
    const arg = args[i];
    const isFn = arg.type === 'ArrowFunctionExpression' || arg.type === 'FunctionExpression';
    if (i === args.length - 1) {
      handlerNode = arg;
      if (!isFn) {
        const name = handlerName(arg);
        if (name) middleware.push(name); // named handler doubles as the controller ref
      }
    } else {
      const name = handlerName(arg);
      if (name && name !== '(anonymous)') middleware.push(name);
    }
  }
  return { middleware, handlerNode };
}

function analyzeEvidence({ method, fullPath, middleware, handlerSource }) {
  const authNames = middleware.filter((m) =>
    AUTH_MIDDLEWARE.some((a) => m.toLowerCase().includes(a.toLowerCase()))
  );
  const roleNames = middleware.filter((m) =>
    ROLE_MIDDLEWARE.some((a) => m.toLowerCase().includes(a.toLowerCase()))
  );

  const handlerHasAuth = includesAny(handlerSource, ['req.user', ...AUTH_MIDDLEWARE]);
  const ownershipInHandler = includesAny(handlerSource, OWNERSHIP_HINTS);
  const usesClientUserId =
    /req\.(body|query|params)\.(userId|ownerId|accountId|workspaceId|tenantId)/i.test(
      handlerSource
    );
  const returnsSensitive = SENSITIVE_FIELDS.some((f) =>
    new RegExp(`\\b${f}\\b`, 'i').test(handlerSource)
  );

  const authEvidence = {
    hasAuth: authNames.length > 0 || handlerHasAuth,
    fromMiddleware: authNames,
    fromHandler: handlerHasAuth,
  };
  const roleEvidence = {
    hasRole: roleNames.length > 0,
    fromMiddleware: roleNames,
  };
  const ownershipEvidence = {
    hasOwnership: ownershipInHandler,
    usesClientSuppliedOwner: usesClientUserId,
    hints: OWNERSHIP_HINTS.filter((h) => String(handlerSource).toLowerCase().includes(h.toLowerCase())),
  };

  const riskFlags = [];
  const hasIdParam = /\/:\w*id\b/i.test(fullPath) || /\/:id\b/.test(fullPath);
  const isMutation = MUTATION_METHODS.has(method);
  const isAdminLike = ADMIN_PATH_RE.test(fullPath);

  if (isMutation && !authEvidence.hasAuth) riskFlags.push('MUTATION_WITHOUT_AUTH_EVIDENCE');
  if (isAdminLike && !roleEvidence.hasRole) riskFlags.push('ADMIN_ROUTE_WITHOUT_ROLE_EVIDENCE');
  if (hasIdParam && !ownershipEvidence.hasOwnership) riskFlags.push('MISSING_OWNERSHIP_CHECK');
  if (usesClientUserId) riskFlags.push('USES_CLIENT_SUPPLIED_USERID');
  if (returnsSensitive) riskFlags.push('RETURNS_SENSITIVE_FIELDS');
  if (isMutation && !includesAny(handlerSource, ['validate', 'zod', 'schema.parse', 'joi', 'check(']))
    riskFlags.push('MUTATION_WITHOUT_VALIDATION_EVIDENCE');
  if (isAdminLike) riskFlags.push('SENSITIVE_ROUTE');

  return { authEvidence, roleEvidence, ownershipEvidence, riskFlags, returnsSensitive };
}

/**
 * Scan a single JS file for Express routes.
 * @returns {Array} raw route records (with handlerSource for downstream scanners)
 */
function scanExpressRoutes(content, filePath, { mountPrefix = '' } = {}) {
  const ast = parseJs(content);
  if (!ast) return scanWithRegex(content, filePath, mountPrefix);

  // Map router variable name -> mount prefix discovered via app.use('/x', routerVar)
  const localMounts = {};
  walk.simple(ast, {
    CallExpression(node) {
      const name = calleeName(node);
      if (!name || !/\.use$/.test(name)) return;
      const [first, second] = node.arguments;
      if (first && first.type === 'Literal' && typeof first.value === 'string' && second) {
        const routerVar = memberName(second);
        if (routerVar) localMounts[routerVar] = first.value;
      }
    },
  });

  const routes = [];
  walk.simple(ast, {
    CallExpression(node) {
      const name = calleeName(node);
      if (!name) return;
      const parts = name.split('.');
      const method = parts[parts.length - 1];
      const host = parts.slice(0, -1).join('.');
      if (!HTTP_METHODS.includes(method)) return;
      const args = node.arguments;
      if (!args.length || args[0].type !== 'Literal' || typeof args[0].value !== 'string') return;
      if (method === 'use') return;

      const routePath = args[0].value;
      const { middleware, handlerNode } = extractMiddlewareAndHandler(args);
      const localPrefix = localMounts[host] || '';
      const fullPath = joinPaths(joinPaths(mountPrefix, localPrefix), routePath);

      let handlerSource = '';
      if (handlerNode && handlerNode.start != null && handlerNode.end != null) {
        handlerSource = content.slice(handlerNode.start, handlerNode.end);
      }

      const evidence = analyzeEvidence({
        method: method.toUpperCase(),
        fullPath,
        middleware,
        handlerSource,
      });

      routes.push({
        method: method.toUpperCase(),
        path: fullPath,
        filePath,
        line: lineFromIndex(content, node.start),
        handlerName: handlerNode ? handlerName(handlerNode) : null,
        controllerName: middleware.find((m) => /controller|handler/i.test(m)) || null,
        middleware,
        handlerSource,
        ...evidence,
      });
    },
  });

  return routes;
}

// Fallback when acorn can't parse (TS/JSX). Regex-based, lower fidelity.
function scanWithRegex(content, filePath, mountPrefix) {
  const routes = [];
  const re = /\b(?:app|router|server)\s*\.\s*(get|post|put|patch|delete|all)\s*\(\s*['"`]([^'"`]+)['"`]/g;
  let m;
  while ((m = re.exec(content))) {
    const method = m[1].toUpperCase();
    const fullPath = joinPaths(mountPrefix, m[2]);
    const evidence = analyzeEvidence({ method, fullPath, middleware: [], handlerSource: '' });
    routes.push({
      method,
      path: fullPath,
      filePath,
      line: lineFromIndex(content, m.index),
      handlerName: null,
      controllerName: null,
      middleware: [],
      handlerSource: '',
      ...evidence,
    });
  }
  return routes;
}

module.exports = { scanExpressRoutes, joinPaths, HTTP_METHODS };
