'use strict';

const acorn = require('acorn');
const walk = require('acorn-walk');

// Parse JS source into an ESTree AST. Returns null if the file can't be parsed
// (e.g. TypeScript/JSX syntax acorn doesn't understand) so callers can fall
// back to regex heuristics instead of crashing the scan.
function parseJs(source) {
  const options = {
    ecmaVersion: 'latest',
    sourceType: 'module',
    allowReturnOutsideFunction: true,
    allowAwaitOutsideFunction: true,
    locations: true,
  };
  try {
    return acorn.parse(source, options);
  } catch (e1) {
    try {
      return acorn.parse(source, { ...options, sourceType: 'script' });
    } catch (e2) {
      return null;
    }
  }
}

// Return 1-based line number for a character index in source.
function lineFromIndex(source, index) {
  if (index == null || index < 0) return null;
  let line = 1;
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source[i] === '\n') line += 1;
  }
  return line;
}

// Extract a small code snippet (a few lines) around a line number.
function snippetAround(source, line, radius = 2) {
  if (!line) return '';
  const lines = source.split('\n');
  const start = Math.max(0, line - 1 - radius);
  const end = Math.min(lines.length, line + radius);
  return lines.slice(start, end).join('\n');
}

// Get the dotted callee name of a CallExpression, e.g. router.get -> "router.get".
function calleeName(node) {
  if (!node || node.type !== 'CallExpression') return null;
  return memberName(node.callee);
}

function memberName(node) {
  if (!node) return null;
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'ThisExpression') return 'this';
  if (node.type === 'MemberExpression') {
    const obj = memberName(node.object);
    const prop = node.computed ? '[computed]' : memberName(node.property);
    return obj && prop ? `${obj}.${prop}` : prop;
  }
  return null;
}

// Best-effort identifier/string name for a function/handler argument.
function handlerName(node) {
  if (!node) return null;
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression') return memberName(node);
  if (node.type === 'FunctionExpression' && node.id) return node.id.name;
  if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') {
    return '(anonymous)';
  }
  return null;
}

module.exports = {
  parseJs,
  walk,
  lineFromIndex,
  snippetAround,
  calleeName,
  memberName,
  handlerName,
};
