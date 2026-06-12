'use strict';

const fs = require('fs');
const net = require('net');
const path = require('path');
const axios = require('axios');

const { env } = require('../config/env');
const logger = require('../config/logger');
const { runCommand, startProcess } = require('./commandRunner');
const { IGNORED_DIRS } = require('../services/fileIndex.service');

const log = logger.child('sandbox');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

async function waitForHealth(baseUrl, { attempts = 30, intervalMs = 500 } = {}) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const res = await axios.get(`${baseUrl}/health`, { timeout: 1500, validateStatus: () => true });
      if (res.status < 500) return true;
    } catch {
      /* not up yet */
    }
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

// Prepare and start the sample target in an isolated sandbox dir using SQLite.
// Returns { baseUrl, child, sandboxDir, logs }. Caller must call stop(child).
async function start(project, { onLog = () => {}, timeoutMs = 180000 } = {}) {
  const logs = [];
  const record = (line) => {
    logs.push(`[${new Date().toISOString()}] ${line}`);
    onLog(line);
  };

  const sourceDir = project.localPath || env.sampleTargetDir;
  const sandboxDir = path.join(env.sandboxesDir, `sample-${project.id}`);
  fs.rmSync(sandboxDir, { recursive: true, force: true });
  copyDir(sourceDir, sandboxDir);
  record(`Copied sample target into sandbox: ${sandboxDir}`);

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const dbFile = path.join(sandboxDir, 'sandbox.db');
  const childEnv = {
    NODE_ENV: 'test',
    PORT: String(port),
    DATABASE_URL: `file:${dbFile}`,
    JWT_SECRET: 'sandbox_only_secret',
  };

  // Install deps WITHOUT running lifecycle scripts (safety).
  record('Installing dependencies (--ignore-scripts)...');
  const install = await runCommand('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund'], {
    cwd: sandboxDir,
    env: childEnv,
    timeoutMs,
  });
  if (install.code !== 0) {
    record(`npm install failed (code ${install.code})`);
    throw new Error(`Sandbox npm install failed: ${install.stderr.slice(-500)}`);
  }

  // Prisma generate + push schema + seed.
  record('Generating Prisma client...');
  await runCommand('npx', ['prisma', 'generate'], { cwd: sandboxDir, env: childEnv, timeoutMs });
  record('Pushing schema to SQLite...');
  await runCommand('npx', ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss'], {
    cwd: sandboxDir,
    env: childEnv,
    timeoutMs,
  });
  record('Seeding sandbox database...');
  await runCommand('node', ['prisma/seed.js'], { cwd: sandboxDir, env: childEnv, timeoutMs: 60000 });

  // Start the server.
  record(`Starting sample target on ${baseUrl}...`);
  const child = startProcess('node', ['src/server.js'], { cwd: sandboxDir, env: childEnv });
  child.stdout?.on('data', (d) => record(`[app] ${d.toString().trim()}`));
  child.stderr?.on('data', (d) => record(`[app:err] ${d.toString().trim()}`));

  const healthy = await waitForHealth(baseUrl);
  if (!healthy) {
    try {
      child.kill('SIGKILL');
    } catch {
      /* ignore */
    }
    throw new Error('Sample target did not become healthy in time');
  }
  record('Sample target is healthy.');

  return { baseUrl, child, sandboxDir, logs };
}

function stop(child) {
  if (!child) return;
  try {
    child.kill('SIGKILL');
  } catch {
    /* ignore */
  }
}

module.exports = { start, stop, getFreePort };
