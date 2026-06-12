'use strict';

// Minimal OpenAPI 3.0 description of the ForgeSec AI API. Served at
// /api/docs/openapi.json. Not exhaustive — documents the primary surface.
const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ForgeSec AI API',
    version: '1.0.0',
    description:
      'Autonomous AppSec validation for developers. Defensive-only: analyses code you own/are authorised to test.',
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: {
        type: 'object',
        properties: { message: { type: 'string' }, errors: { type: 'array', items: { type: 'object' } } },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/register': { post: { summary: 'Register a user + workspace', security: [] } },
    '/auth/login': { post: { summary: 'Login', security: [] } },
    '/auth/me': { get: { summary: 'Current user + workspace' } },
    '/dashboard': { get: { summary: 'Workspace dashboard stats' } },
    '/projects': { get: { summary: 'List projects' }, post: { summary: 'Create project' } },
    '/projects/{id}': { get: { summary: 'Project detail' }, put: { summary: 'Update' }, delete: { summary: 'Delete (OWNER)' } },
    '/imports/sample': { post: { summary: 'Import bundled sample target' } },
    '/imports/zip': { post: { summary: 'Import a .zip codebase' } },
    '/imports/github': { post: { summary: 'Import a GitHub repository' } },
    '/scans': { get: { summary: 'List scans' }, post: { summary: 'Start a scan' } },
    '/scans/{id}': { get: { summary: 'Scan detail' } },
    '/scans/{id}/logs': { get: { summary: 'Scan logs' } },
    '/findings': { get: { summary: 'List findings' } },
    '/findings/{id}': { get: { summary: 'Finding detail' } },
    '/findings/{id}/status': { patch: { summary: 'Update finding status' } },
    '/projects/{id}/routes': { get: { summary: 'Route map' } },
    '/projects/{id}/models': { get: { summary: 'Data models' } },
    '/projects/{id}/tests': { get: { summary: 'Generated tests' } },
    '/projects/{id}/patches': { get: { summary: 'Patch suggestions' } },
    '/reports': { get: { summary: 'List reports' }, post: { summary: 'Generate report' } },
    '/reports/{id}/download': { get: { summary: 'Download report' } },
    '/settings/workspace': { get: { summary: 'Get settings' }, put: { summary: 'Update settings' } },
    '/audit': { get: { summary: 'Audit log (ADMIN)' } },
  },
};

module.exports = { openapiSpec };
