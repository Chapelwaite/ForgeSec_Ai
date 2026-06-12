'use strict';

const fs = require('fs');
const path = require('path');

// Detect the technology stack from indexed files on disk.
// Returns the detectedStack JSON used across the UI and scanners.
function detectStack(project, loadedFiles) {
  const rootDir = project.localPath;
  const files = loadedFiles || [];
  const byPath = new Map(files.map((f) => [f.path, f]));

  const has = (rel) => byPath.has(rel) || (rootDir && fs.existsSync(path.join(rootDir, rel)));
  const findByName = (name) => files.find((f) => f.path.split('/').pop() === name);
  const anyContent = (re) => files.some((f) => re.test(f.content || ''));

  let pkg = null;
  const pkgFile = findByName('package.json');
  if (pkgFile) {
    try {
      pkg = JSON.parse(pkgFile.content);
    } catch {
      pkg = null;
    }
  }
  const deps = pkg ? { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) } : {};

  // Backend framework
  let backend = null;
  if (deps.next) backend = 'Next.js';
  else if (deps.express || anyContent(/require\(['"]express['"]\)|from ['"]express['"]/)) backend = 'Express';
  else if (deps['@nestjs/core']) backend = 'NestJS';
  else if (deps.fastify) backend = 'Fastify';
  else if (anyContent(/Illuminate\\/) || has('artisan')) backend = 'Laravel';
  else if (anyContent(/from django/) || has('manage.py')) backend = 'Django';

  // Frontend
  let frontend = null;
  if (deps.next) frontend = 'Next.js';
  else if (deps.vite && deps.react) frontend = 'React/Vite';
  else if (deps.react) frontend = 'React';
  else if (deps.vue) frontend = 'Vue';
  else if (deps.svelte) frontend = 'Svelte';

  // ORM
  let orm = null;
  if (deps['@prisma/client'] || deps.prisma || files.some((f) => f.language === 'prisma')) orm = 'Prisma';
  else if (deps.sequelize) orm = 'Sequelize';
  else if (deps.mongoose) orm = 'Mongoose';
  else if (deps.typeorm) orm = 'TypeORM';

  // Package manager
  let packageManager = 'npm';
  if (has('pnpm-lock.yaml')) packageManager = 'pnpm';
  else if (has('yarn.lock')) packageManager = 'yarn';

  // Test framework
  let testFramework = null;
  if (deps.jest || anyContent(/from ['"]@jest/)) testFramework = 'Jest';
  else if (deps.vitest) testFramework = 'Vitest';
  else if (deps['@playwright/test'] || deps.playwright) testFramework = 'Playwright';
  if (deps.supertest && !testFramework) testFramework = 'Jest';

  const hasDocker = has('Dockerfile') || has('docker-compose.yml') || has('docker-compose.yaml');
  const language = files.some((f) => f.language === 'typescript') ? 'TypeScript' : 'JavaScript';

  // Confidence: HIGH when we have a package.json and recognised backend/orm.
  let confidence = 'LOW';
  if (pkg && (backend || frontend)) confidence = 'MEDIUM';
  if (pkg && backend && orm) confidence = 'HIGH';

  // Whether ForgeSec has deep-scan support for this stack.
  const deepSupported = backend === 'Express' && (orm === 'Prisma' || !orm);

  return {
    backend,
    frontend,
    orm,
    language,
    packageManager,
    testFramework,
    hasDocker,
    confidence,
    deepSupported,
    packageName: pkg?.name || null,
    dependencyCount: Object.keys(deps).length,
  };
}

module.exports = { detectStack };
