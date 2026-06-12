'use strict';

// Tiny dependency-free leveled logger. Keeps output readable in the worker and
// API process without pulling in a heavy logging framework.

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const activeLevel = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

function ts() {
  return new Date().toISOString();
}

function emit(level, args) {
  if (LEVELS[level] > activeLevel) return;
  const prefix = `[${ts()}] ${level.toUpperCase()}`;
  // eslint-disable-next-line no-console
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  fn(prefix, ...args);
}

const logger = {
  error: (...args) => emit('error', args),
  warn: (...args) => emit('warn', args),
  info: (...args) => emit('info', args),
  debug: (...args) => emit('debug', args),
  child: (scope) => ({
    error: (...args) => emit('error', [`(${scope})`, ...args]),
    warn: (...args) => emit('warn', [`(${scope})`, ...args]),
    info: (...args) => emit('info', [`(${scope})`, ...args]),
    debug: (...args) => emit('debug', [`(${scope})`, ...args]),
  }),
};

module.exports = logger;
