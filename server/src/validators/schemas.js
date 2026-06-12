'use strict';

const { z } = require('zod');

const email = z.string().trim().email('A valid email is required');
const password = z.string().min(8, 'Password must be at least 8 characters').max(200);

const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').max(120),
  workspaceName: z.string().trim().min(1, 'Workspace name is required').max(120),
  email,
  password,
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: password,
});

const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

const settingsSchema = z.object({
  safeMode: z.boolean().optional(),
  allowSandboxExecution: z.boolean().optional(),
  allowPatchGeneration: z.boolean().optional(),
  allowReportGeneration: z.boolean().optional(),
  maxScanDepth: z.number().int().min(1).max(10).optional(),
  maxRequestsPerScan: z.number().int().min(1).max(2000).optional(),
  maxScanDurationMinutes: z.number().int().min(1).max(120).optional(),
});

const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(120),
  description: z.string().max(2000).optional(),
  sourceType: z.enum(['ZIP_UPLOAD', 'GITHUB', 'SAMPLE_TARGET', 'MANUAL']).default('MANUAL'),
  repoUrl: z.string().url().optional(),
  githubOwner: z.string().optional(),
  githubRepo: z.string().optional(),
  githubBranch: z.string().optional(),
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(2000).optional().nullable(),
});

const importSampleSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
});

const importGithubSchema = z.object({
  repoUrl: z.string().url('A valid GitHub repository URL is required'),
  branch: z.string().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  token: z.string().optional(),
});

const createScanSchema = z.object({
  projectId: z.string().min(1, 'projectId is required'),
  type: z
    .enum(['FULL', 'SAST', 'DAST', 'IAST', 'DEPENDENCY', 'CONFIG', 'AUTHZ', 'PATCH_VALIDATION'])
    .default('FULL'),
});

const findingStatusSchema = z.object({
  status: z.enum(['OPEN', 'TRIAGED', 'FIX_IN_PROGRESS', 'FIXED', 'ACCEPTED_RISK', 'FALSE_POSITIVE']),
  message: z.string().max(1000).optional(),
});

const findingEventSchema = z.object({
  type: z.string().min(1).max(60),
  message: z.string().min(1).max(1000),
  metadata: z.record(z.any()).optional(),
});

const testStatusSchema = z.object({
  status: z.enum(['GENERATED', 'APPLIED', 'PASSED', 'FAILED', 'SKIPPED']),
});

const patchStatusSchema = z.object({
  status: z.enum(['SUGGESTED', 'APPLIED', 'REJECTED', 'NEEDS_REVIEW']),
});

const generateTestsSchema = z.object({
  findingId: z.string().optional(),
  type: z.enum(['AUTHORIZATION', 'VALIDATION', 'SENSITIVE_RESPONSE', 'ALL']).default('ALL'),
});

const createReportSchema = z.object({
  projectId: z.string().min(1, 'projectId is required'),
  scanId: z.string().optional(),
  type: z.enum(['PDF', 'JSON', 'SARIF', 'CSV']).default('PDF'),
});

module.exports = {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  updateWorkspaceSchema,
  settingsSchema,
  createProjectSchema,
  updateProjectSchema,
  importSampleSchema,
  importGithubSchema,
  createScanSchema,
  findingStatusSchema,
  findingEventSchema,
  testStatusSchema,
  patchStatusSchema,
  generateTestsSchema,
  createReportSchema,
};
