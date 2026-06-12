// Status → badge classes for findings, scans, projects, tests, patches.
const base = 'badge ';

export const FINDING_STATUS = {
  OPEN: base + 'bg-sev-critical/15 text-red-400 ring-1 ring-sev-critical/30',
  TRIAGED: base + 'bg-sev-info/15 text-blue-400 ring-1 ring-sev-info/30',
  FIX_IN_PROGRESS: base + 'bg-sev-medium/15 text-yellow-400 ring-1 ring-sev-medium/30',
  FIXED: base + 'bg-sev-low/15 text-green-400 ring-1 ring-sev-low/30',
  ACCEPTED_RISK: base + 'bg-purple-500/15 text-purple-300 ring-1 ring-purple-500/30',
  FALSE_POSITIVE: base + 'bg-ink-600 text-slate-400 ring-1 ring-ink-600',
};

export const SCAN_STATUS = {
  QUEUED: base + 'bg-ink-600 text-slate-300',
  RUNNING: base + 'bg-sev-info/15 text-blue-400 ring-1 ring-sev-info/30',
  COMPLETED: base + 'bg-sev-low/15 text-green-400 ring-1 ring-sev-low/30',
  FAILED: base + 'bg-sev-critical/15 text-red-400 ring-1 ring-sev-critical/30',
  CANCELLED: base + 'bg-ink-600 text-slate-400',
};

export const PROJECT_STATUS = {
  IMPORTING: base + 'bg-sev-info/15 text-blue-400 ring-1 ring-sev-info/30',
  READY: base + 'bg-sev-low/15 text-green-400 ring-1 ring-sev-low/30',
  FAILED: base + 'bg-sev-critical/15 text-red-400 ring-1 ring-sev-critical/30',
  ARCHIVED: base + 'bg-ink-600 text-slate-400',
};

export const TEST_STATUS = {
  GENERATED: base + 'bg-sev-info/15 text-blue-400',
  APPLIED: base + 'bg-accent-500/15 text-accent-400',
  PASSED: base + 'bg-sev-low/15 text-green-400',
  FAILED: base + 'bg-sev-critical/15 text-red-400',
  SKIPPED: base + 'bg-ink-600 text-slate-400',
};

export const PATCH_STATUS = {
  SUGGESTED: base + 'bg-sev-info/15 text-blue-400',
  APPLIED: base + 'bg-sev-low/15 text-green-400',
  REJECTED: base + 'bg-sev-critical/15 text-red-400',
  NEEDS_REVIEW: base + 'bg-sev-medium/15 text-yellow-400',
};

export function humanize(s) {
  return String(s || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}
