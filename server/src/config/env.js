'use strict';

const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

function bool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value).toLowerCase() === 'true';
}

function int(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

const STORAGE_DIR = path.resolve(process.cwd(), process.env.STORAGE_DIR || './storage');

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: int(process.env.PORT, 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  jwtSecret: process.env.JWT_SECRET || 'change_this_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  storageDir: STORAGE_DIR,
  uploadsDir: path.join(STORAGE_DIR, 'uploads'),
  reposDir: path.join(STORAGE_DIR, 'repos'),
  sandboxesDir: path.join(STORAGE_DIR, 'sandboxes'),
  reportsDir: path.join(STORAGE_DIR, 'reports'),
  maxUploadMb: int(process.env.MAX_UPLOAD_MB, 50),

  safeMode: bool(process.env.SAFE_MODE, true),
  allowSandboxExecution: bool(process.env.ALLOW_SANDBOX_EXECUTION, true),
  maxScanDurationMinutes: int(process.env.MAX_SCAN_DURATION_MINUTES, 20),
  maxRequestsPerScan: int(process.env.MAX_REQUESTS_PER_SCAN, 200),

  sampleTargetDir: path.resolve(
    process.cwd(),
    process.env.SAMPLE_TARGET_DIR || '../sample-targets/vulnerable-express-demo'
  ),

  // When true, scan/import/report jobs run inline in the API process instead of
  // going through the BullMQ worker. Useful for demos without a Redis worker.
  inlineWorker: bool(process.env.INLINE_WORKER, false),
};

module.exports = { env, bool, int };
