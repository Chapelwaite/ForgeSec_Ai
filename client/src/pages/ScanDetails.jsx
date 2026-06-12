import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Bug,
  Clock,
  FileCode2,
  FileText,
  FlaskConical,
  GitBranch,
  Layers,
  ListChecks,
  RefreshCw,
  Route as RouteIcon,
  ScrollText,
  ShieldAlert,
  Wrench,
} from 'lucide-react';

import { scansApi } from '../api/scansApi';
import { errMsg } from '../api/axios';
import { useToast } from '../hooks/useToast';
import { usePolling } from '../hooks/usePolling';

import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { CardHeader, CardBody } from '../components/ui/Card';
import ProgressBar from '../components/ui/ProgressBar';
import CodeBlock from '../components/ui/CodeBlock';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner, { Skeleton } from '../components/ui/LoadingSpinner';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import StatCard from '../components/dashboard/StatCard';
import ScanStatusBadge from '../components/scans/ScanStatusBadge';

import { humanize } from '../utils/statusColor';
import { riskLabel, riskColor } from '../utils/riskScore';
import { formatDate, timeAgo } from '../utils/formatDate';
import { formatDuration } from '../utils/formatDuration';
import { SEVERITY_META, SEVERITY_ORDER } from '../utils/severityColor';

const TYPE_TONE = {
  FULL: 'accent',
  SAST: 'blue',
  DAST: 'yellow',
  IAST: 'accent',
  DEPENDENCY: 'green',
  CONFIG: 'neutral',
  AUTHZ: 'red',
};

const JOB_TONE = {
  COMPLETED: 'green',
  RUNNING: 'blue',
  QUEUED: 'neutral',
  FAILED: 'red',
  CANCELLED: 'neutral',
  PENDING: 'neutral',
};

// Coerce summary values (object can hold either {critical} or {CRITICAL}) into a number.
function pickNum(obj, ...keys) {
  if (!obj || typeof obj !== 'object') return 0;
  for (const k of keys) {
    if (obj[k] != null && !Number.isNaN(Number(obj[k]))) return Number(obj[k]);
  }
  return 0;
}

function progressTone(status) {
  if (status === 'COMPLETED') return 'green';
  if (status === 'FAILED' || status === 'CANCELLED') return 'red';
  return 'accent';
}

export default function ScanDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [scan, setScan] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);

  const status = scan?.status;
  const isRunning = status === 'RUNNING' || status === 'QUEUED';

  const loadScanAndLogs = useCallback(async () => {
    try {
      const [scanRes, logRes] = await Promise.all([
        scansApi.get(id),
        scansApi.logs(id).catch(() => null),
      ]);
      setScan(scanRes.scan);
      if (logRes && Array.isArray(logRes.logs)) {
        setLogs(logRes.logs);
      } else if (Array.isArray(scanRes.scan?.jobs)) {
        // Fall back to flattening per-job logs.
        const flat = scanRes.scan.jobs.flatMap((j) =>
          Array.isArray(j.logs) ? j.logs : [],
        );
        setLogs(flat);
      }
      setError('');
    } catch (e) {
      setError(errMsg(e));
    }
  }, [id]);

  // Initial load.
  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      await loadScanAndLogs();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadScanAndLogs]);

  // Live polling while running.
  usePolling(loadScanAndLogs, 2500, isRunning);

  const handleCancel = async () => {
    try {
      await scansApi.cancel(id);
      toast.success('Scan cancellation requested');
      await loadScanAndLogs();
    } catch (e) {
      toast.error(errMsg(e));
      throw e;
    }
  };

  const jobs = scan?.jobs || [];

  // Overall progress: average of job progress, falling back to completed/total.
  const overallProgress = useMemo(() => {
    if (status === 'COMPLETED') return 100;
    if (!jobs.length) return status === 'RUNNING' ? 5 : 0;
    const withProgress = jobs.filter((j) => typeof j.progress === 'number');
    if (withProgress.length) {
      const sum = withProgress.reduce((a, j) => a + (j.progress || 0), 0);
      return Math.round(sum / withProgress.length);
    }
    const done = jobs.filter((j) => j.status === 'COMPLETED').length;
    return Math.round((done / jobs.length) * 100);
  }, [jobs, status]);

  const completedJobs = jobs.filter((j) => j.status === 'COMPLETED').length;

  const summary = scan?.summary || {};
  const counts = scan?._count || {};

  const sevCounts = useMemo(
    () => ({
      CRITICAL: pickNum(summary, 'critical', 'CRITICAL'),
      HIGH: pickNum(summary, 'high', 'HIGH'),
      MEDIUM: pickNum(summary, 'medium', 'MEDIUM'),
      LOW: pickNum(summary, 'low', 'LOW'),
      INFO: pickNum(summary, 'info', 'INFO'),
    }),
    [summary],
  );

  const totalFindings =
    sevCounts.CRITICAL +
    sevCounts.HIGH +
    sevCounts.MEDIUM +
    sevCounts.LOW +
    sevCounts.INFO || pickNum(counts, 'findings');

  const projectId = scan?.project?.id;

  // ---------- Loading skeleton ----------
  if (loading && !scan) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-40" />
        <div className="stat-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  // ---------- Hard error (no scan) ----------
  if (!scan) {
    return (
      <div className="space-y-6">
        <Button as={Link} to="/scans" variant="ghost" size="sm" icon={ArrowLeft}>
          Back to scans
        </Button>
        <EmptyState
          icon={ShieldAlert}
          title="Scan not found"
          description={error || 'This scan could not be loaded. It may have been removed.'}
          action={
            <Button variant="secondary" icon={RefreshCw} onClick={loadScanAndLogs}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Button as={Link} to="/scans" variant="ghost" size="sm" icon={ArrowLeft} className="!px-2">
        Back to scans
      </Button>

      {/* Header */}
      <div className="card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-100">Scan #{scan.scanNumber}</h1>
              <Badge tone={TYPE_TONE[scan.type] || 'neutral'}>{humanize(scan.type)}</Badge>
              <ScanStatusBadge status={scan.status} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
              {scan.project ? (
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-slate-500" />
                  <Link className="link" to={`/projects/${projectId}`}>
                    {scan.project.name}
                  </Link>
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-500" />
                {scan.startedAt ? (
                  <span title={formatDate(scan.startedAt)}>Started {timeAgo(scan.startedAt)}</span>
                ) : (
                  <span>Created {timeAgo(scan.createdAt)}</span>
                )}
              </span>
              {scan.startedAt ? (
                <span className="inline-flex items-center gap-1.5">
                  <RefreshCw className="h-4 w-4 text-slate-500" />
                  {formatDuration(scan.startedAt, scan.finishedAt)}
                </span>
              ) : null}
              {scan.createdBy?.fullName ? (
                <span className="text-slate-500">by {scan.createdBy.fullName}</span>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {projectId ? (
              <Button
                as={Link}
                to={`/findings?projectId=${projectId}`}
                variant="secondary"
                size="sm"
                icon={Bug}
              >
                View findings
              </Button>
            ) : null}
            {isRunning ? (
              <Button
                variant="danger"
                size="sm"
                icon={Ban}
                onClick={() => setConfirmCancel(true)}
              >
                Cancel scan
              </Button>
            ) : null}
          </div>
        </div>

        {/* Overall progress while running */}
        {isRunning ? (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 text-slate-300">
                <LoadingSpinner label="" className="!py-0" />
                {scan.status === 'QUEUED' ? 'Queued — waiting to start…' : 'Analyzing target…'}
              </span>
              <span className="font-mono text-slate-400">
                {completedJobs}/{jobs.length || '—'} jobs · {overallProgress}%
              </span>
            </div>
            <ProgressBar value={overallProgress} tone="accent" />
          </div>
        ) : null}
      </div>

      {/* FAILED panel */}
      {scan.status === 'FAILED' ? (
        <div className="panel border-sev-critical/40 bg-sev-critical/5">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-sev-critical/15 p-2 text-red-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-red-300">Scan failed</h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-red-200/80">
                {scan.errorMessage || 'The scan terminated unexpectedly. Check the log output below for details.'}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {scan.status === 'CANCELLED' ? (
        <div className="panel border-ink-600 bg-ink-800/40">
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Ban className="h-4 w-4" />
            This scan was cancelled{scan.finishedAt ? ` ${timeAgo(scan.finishedAt)}` : ''}. Partial
            results may be incomplete.
          </p>
        </div>
      ) : null}

      {/* Summary stat cards once COMPLETED */}
      {scan.status === 'COMPLETED' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="section-title">Results summary</h2>
            <div
              className="inline-flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-900/60 px-3 py-1.5 text-sm"
              title={`Risk score ${scan.riskScore ?? '—'}`}
            >
              <span className="text-slate-400">Risk</span>
              <span className="font-bold" style={{ color: riskColor(scan.riskScore) }}>
                {scan.riskScore ?? '—'}
              </span>
              <span className="text-slate-500">·</span>
              <span style={{ color: riskColor(scan.riskScore) }}>{riskLabel(scan.riskScore)}</span>
            </div>
          </div>

          {/* Severity breakdown */}
          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-400">
                <span className="text-2xl font-bold text-slate-100">{totalFindings}</span>{' '}
                {totalFindings === 1 ? 'finding' : 'findings'} detected
              </p>
              {scan.weakestArea ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-slate-400">
                  <ShieldAlert className="h-4 w-4 text-sev-high" />
                  Weakest area:{' '}
                  <span className="font-medium text-slate-200">{humanize(scan.weakestArea)}</span>
                </span>
              ) : null}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {SEVERITY_ORDER.map((sev) => {
                const meta = SEVERITY_META[sev];
                return (
                  <div
                    key={sev}
                    className="rounded-lg border border-ink-700 bg-ink-900/50 p-3 text-center"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                      <span className="text-xs uppercase tracking-wide text-slate-400">
                        {meta.label}
                      </span>
                    </div>
                    <p
                      className="mt-1 text-2xl font-bold"
                      style={{ color: sevCounts[sev] ? meta.hex : '#64748b' }}
                    >
                      {sevCounts[sev]}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Coverage stats */}
          <div className="stat-grid">
            <StatCard
              title="Files analyzed"
              value={pickNum(summary, 'filesAnalyzed', 'files') || pickNum(counts, 'files')}
              icon={FileCode2}
              tone="blue"
            />
            <StatCard
              title="Routes mapped"
              value={pickNum(summary, 'routesMapped', 'routes')}
              icon={RouteIcon}
              tone="accent"
            />
            <StatCard
              title="Data models"
              value={pickNum(summary, 'modelsMapped', 'models', 'dataModels')}
              icon={Layers}
              tone="green"
            />
            <StatCard
              title="Tests generated"
              value={pickNum(summary, 'testsGenerated', 'tests') || pickNum(counts, 'generatedTests')}
              icon={FlaskConical}
              tone="yellow"
            />
            <StatCard
              title="Patches suggested"
              value={pickNum(summary, 'patchesGenerated', 'patches')}
              icon={Wrench}
              tone="accent"
            />
            <StatCard
              title="Reports"
              value={pickNum(counts, 'reports')}
              icon={FileText}
              tone="blue"
            />
          </div>
        </section>
      ) : null}

      {/* Jobs + Logs grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Jobs panel */}
        <div className="card">
          <CardHeader title="Pipeline jobs" subtitle={`${jobs.length} stage${jobs.length === 1 ? '' : 's'}`} icon={ListChecks} />
          <CardBody className="space-y-3">
            {jobs.length === 0 ? (
              <EmptyState
                icon={GitBranch}
                title="No jobs yet"
                description={
                  isRunning
                    ? 'Pipeline stages will appear here as the scan spins up.'
                    : 'This scan produced no job records.'
                }
              />
            ) : (
              jobs.map((job) => {
                const jobProgress =
                  job.status === 'COMPLETED'
                    ? 100
                    : typeof job.progress === 'number'
                    ? job.progress
                    : 0;
                return (
                  <div key={job.id} className="rounded-lg border border-ink-700 bg-ink-900/40 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-medium text-slate-200">{job.name}</span>
                      <div className="flex items-center gap-2">
                        {job.status === 'RUNNING' ? (
                          <span className="font-mono text-xs text-slate-400">{jobProgress}%</span>
                        ) : null}
                        <Badge tone={JOB_TONE[job.status] || 'neutral'}>{humanize(job.status)}</Badge>
                      </div>
                    </div>
                    <ProgressBar
                      className="mt-2.5"
                      value={jobProgress}
                      tone={progressTone(job.status)}
                    />
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {job.startedAt
                          ? `Ran ${formatDuration(job.startedAt, job.finishedAt)}`
                          : 'Pending'}
                      </span>
                      {Array.isArray(job.logs) && job.logs.length ? (
                        <span>{job.logs.length} log lines</span>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </CardBody>
        </div>

        {/* Live log panel */}
        <div className="card flex flex-col">
          <CardHeader
            title="Live log"
            subtitle={isRunning ? 'Streaming…' : 'Final output'}
            icon={ScrollText}
            action={
              isRunning ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-blue-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-400" />
                  Live
                </span>
              ) : (
                <Button variant="ghost" size="sm" icon={RefreshCw} onClick={loadScanAndLogs}>
                  Refresh
                </Button>
              )
            }
          />
          <CardBody className="flex-1">
            {logs.length === 0 ? (
              <EmptyState
                icon={ScrollText}
                title="No log output"
                description={
                  isRunning
                    ? 'Waiting for the scanner to emit log lines…'
                    : 'This scan did not record any log output.'
                }
              />
            ) : (
              <CodeBlock
                code={logs.join('\n')}
                language="log"
                filename={`scan-${scan.scanNumber}.log`}
                maxHeight="28rem"
              />
            )}
          </CardBody>
        </div>
      </div>

      {/* Footer quick links */}
      {scan.status === 'COMPLETED' && projectId ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button as={Link} to={`/findings?projectId=${projectId}`} variant="secondary" icon={Bug}>
            View findings
          </Button>
          <Button as={Link} to={`/projects/${projectId}/tests`} variant="ghost" icon={FlaskConical}>
            Generated tests
          </Button>
          <Button as={Link} to={`/projects/${projectId}/patches`} variant="ghost" icon={Wrench}>
            Patch suggestions
          </Button>
          <Button as={Link} to={`/reports?projectId=${projectId}`} variant="ghost" icon={FileText}>
            Reports
          </Button>
          <Button
            variant="primary"
            icon={RefreshCw}
            className="ml-auto"
            onClick={() => navigate(`/projects/${projectId}`)}
          >
            Back to project
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
        title="Cancel this scan?"
        description="The running scan will be stopped. Any analysis completed so far may be discarded."
        confirmLabel="Cancel scan"
        danger
      />
    </div>
  );
}
