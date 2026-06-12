'use strict';

const { spawn } = require('child_process');
const logger = require('../config/logger');

const log = logger.child('sandbox');

// Allow-list of executables the sandbox may run. Anything else is refused.
const ALLOWED = new Set(['npm', 'npx', 'node']);

// Run a command with a hard timeout and captured output. Resolves with
// { code, stdout, stderr, timedOut }. Never executes anything outside ALLOWED.
function runCommand(cmd, args = [], { cwd, env = {}, timeoutMs = 120000 } = {}) {
  if (!ALLOWED.has(cmd)) {
    return Promise.reject(new Error(`Command not allowed in sandbox: ${cmd}`));
  }
  return new Promise((resolve) => {
    log.debug(`run: ${cmd} ${args.join(' ')} (cwd=${cwd})`);
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, ...env },
      shell: process.platform === 'win32', // npm is a .cmd shim on Windows
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        /* ignore */
      }
    }, timeoutMs);

    child.stdout?.on('data', (d) => {
      stdout += d.toString();
      if (stdout.length > 200000) stdout = stdout.slice(-200000);
    });
    child.stderr?.on('data', (d) => {
      stderr += d.toString();
      if (stderr.length > 200000) stderr = stderr.slice(-200000);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: stderr + '\n' + err.message, timedOut });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}

// Start a long-running process (e.g. the sample server). Returns the child so
// the caller can stop it. Does NOT wait for exit.
function startProcess(cmd, args = [], { cwd, env = {} } = {}) {
  if (!ALLOWED.has(cmd)) throw new Error(`Command not allowed in sandbox: ${cmd}`);
  const child = spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    shell: process.platform === 'win32',
    windowsHide: true,
  });
  return child;
}

module.exports = { runCommand, startProcess, ALLOWED };
