import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  Radar,
  Lock,
  FileText,
  Layers,
  GitBranch,
  Folder,
  Route as RouteIcon,
  Database,
  FlaskConical,
  Wrench,
  AlertTriangle,
  Activity,
  Clock,
  User,
  Code2,
  ChevronRight,
  Gauge,
  ListChecks,
  Lightbulb,
  Boxes,
} from 'lucide-react';

import { projectsApi } from '../api/projectsApi';
import { scansApi } from '../api/scansApi';
import { findingsApi } from '../api/findingsApi';
import { reportsApi } from '../api/reportsApi';
import { errMsg } from '../api/axios';

import { useToast } from '../hooks/useToast';

import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import DataTable from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner, { Skeleton } from '../components/ui/LoadingSpinner';

import SeverityBadge from '../components/findings/SeverityBadge';
import FindingStatusBadge from '../components/findings/FindingStatusBadge';
import ScanStatusBadge from '../components/scans/ScanStatusBadge';
import StackBadge from '../components/projects/StackBadge';

import { formatDate, timeAgo } from '../utils/formatDate';
import { riskLabel, riskColor } from '../utils/riskScore';
import { PROJECT_STATUS, humanize } from '../utils/statusColor';
import { SEVERITY_ORDER, severityMeta } from '../utils/severityColor';

const REPORT_TYPES = [
  { value: 'PDF', label: 'PDF — Executive summary' },
  { value: 'JSON', label: 'JSON — Machine readable' },
  { value: 'SARIF', label: 'SARIF — CI / code scanning' },
  { value: 'CSV', label: 'CSV — Spreadsheet export' },
];

const TABS = [
  { key: 'overview', label: 'Overview', icon: Activity },
  { key: 'scans', label: 'Scans', icon: Radar },
  { key: 'findings', label: 'Findings', icon: AlertTriangle },
];

// ---- small inline helpers ----------------------------------------------------

function MetaRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className="mt-0.5 rounded-md bg-ink-700/60 p-1.5 text-slate-400">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
        <div className="mt-0.5 break-words text-sm text-slate-200">{children ?? <span className="text-slate-500">—</span>}</div>
      </div>
    </div>
  );
}

function QuickLink({ to, icon: Icon, title, desc, count }) {
  return (
    <Link
      to={to}
      className="card card-hover group flex items-center gap-3 p-4 transition"
    >
      <div className="rounded-lg bg-accent-500/10 p-2.5 text-accent-400">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-medium text-slate-100">{title}</p>
          {count != null ? (
            <span className="rounded-full bg-ink-700 px-1.5 py-0.5 text-xs text-slate-300">{count}</span>
          ) : null}
        </div>
        <p className="truncate text-xs text-slate-400">{desc}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-accent-400" />
    </Link>
  );
}

function SeverityStrip({ counts }) {
  const items = SEVERITY_ORDER.map((sev) => ({ sev, n: counts?.[sev] || 0 }));
  const total = items.reduce((s, i) => s + i.n, 0);
  if (!total) {
    return <p className="text-sm text-slate-500">No findings recorded for this project.</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {items
        .filter((i) => i.n > 0)
        .map((i) => {
          const meta = severityMeta(i.sev);
          return (
            <span key={i.sev} className={`badge ${meta.badge}`}>
              {meta.label}
              <span className="ml-1 font-semibold">{i.n}</span>
            </span>
          );
        })}
    </div>
  );
}

// Best-effort extraction of "reasons" from a scan summary which may be a
// string, an array, or an object with a reasons/weakestAreaReasons field.
function extractReasons(summary) {
  if (!summary) return [];
  if (Array.isArray(summary)) return summary.map(String).filter(Boolean);
  if (typeof summary === 'string') {
    return summary
      .split(/\n|•|;/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
  }
  if (typeof summary === 'object') {
    const cand =
      summary.reasons ||
      summary.weakestAreaReasons ||
      summary.weakest_area_reasons ||
      summary.highlights ||
      summary.findings;
    if (Array.isArray(cand)) return cand.map(String).filter(Boolean).slice(0, 6);
    if (typeof summary.text === 'string') return extractReasons(summary.text);
  }
  return [];
}

// ---- page --------------------------------------------------------------------

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState('overview');

  const [data, setData] = useState(null); // projectsApi.get response
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [scans, setScans] = useState([]);
  const [scansLoading, setScansLoading] = useState(true);

  const [findings, setFindings] = useState([]);
  const [findingsLoading, setFindingsLoading] = useState(true);

  const [scanBusy, setScanBusy] = useState(null); // which scan type is launching

  const [reportOpen, setReportOpen] = useState(false);
  const [reportType, setReportType] = useState('PDF');
  const [reportBusy, setReportBusy] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await projectsApi.get(id);
      setData(res);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadScans = useCallback(async () => {
    setScansLoading(true);
    try {
      const res = await scansApi.list({ projectId: id });
      setScans(res.scans || []);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setScansLoading(false);
    }
  }, [id, toast]);

  const loadFindings = useCallback(async () => {
    setFindingsLoading(true);
    try {
      const res = await findingsApi.list({ projectId: id, pageSize: 8 });
      setFindings(res.findings || []);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setFindingsLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadProject();
    loadScans();
    loadFindings();
  }, [loadProject, loadScans, loadFindings]);

  const project = data?.project || null;
  const latestScan = data?.latestScan || null;
  const severityCounts = data?.severityCounts || {};
  const riskScore = data?.riskScore ?? project?.riskScore ?? null;
  const weakestArea = data?.weakestArea ?? project?.weakestArea ?? null;
  const topFindings = data?.topFindings || [];
  const counts = project?._count || {};

  const reasons = useMemo(() => extractReasons(latestScan?.summary), [latestScan]);

  const isArchived = project?.status === 'ARCHIVED';
  const isImporting = project?.status === 'IMPORTING';
  const canScan = project && !isImporting && project.status !== 'FAILED';

  const runScan = useCallback(
    async (type) => {
      if (!project) return;
      setScanBusy(type);
      try {
        const res = await scansApi.create({ projectId: id, type });
        const scan = res?.scan;
        toast.success(`${humanize(type)} scan started`);
        if (scan?.id) {
          navigate(`/scans/${scan.id}`);
        } else {
          loadScans();
        }
      } catch (e) {
        toast.error(errMsg(e));
      } finally {
        setScanBusy(null);
      }
    },
    [project, id, navigate, toast, loadScans]
  );

  const submitReport = useCallback(async () => {
    setReportBusy(true);
    try {
      await reportsApi.create({ projectId: id, scanId: latestScan?.id, type: reportType });
      toast.success(`${reportType} report queued`);
      setReportOpen(false);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setReportBusy(false);
    }
  }, [id, latestScan, reportType, toast]);

  // Recommended next action -----------------------------------------------
  const recommendation = useMemo(() => {
    if (!project) return null;
    if (isImporting) return 'Import in progress — the project will be ready to scan shortly.';
    if (project.status === 'FAILED') return 'Import failed. Re-import the source before running a scan.';
    if ((counts.scans ?? scans.length) === 0) return 'Run a full scan to establish a baseline risk score and surface findings.';
    const open = (severityCounts.CRITICAL || 0) + (severityCounts.HIGH || 0);
    if (open > 0) {
      return `You have ${open} high-impact ${open === 1 ? 'finding' : 'findings'} to triage. Generate patches in the Patch Center or hardening tests in the Test Lab.`;
    }
    if (weakestArea) return `Focus remediation on "${humanize(weakestArea)}", the current weakest area. Re-run a targeted scan after fixes.`;
    return 'Baseline looks healthy. Re-run scans after each significant change to catch regressions.';
  }, [project, isImporting, counts.scans, scans.length, severityCounts, weakestArea]);

  // ---- loading / error / not-found -------------------------------------
  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-40" />
        <div className="card p-6">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="mt-3 h-4 w-1/2" />
          <div className="mt-5 flex gap-2">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-28" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-48 w-full lg:col-span-2" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Link to="/projects" className="link inline-flex items-center gap-1 text-sm">
          <ArrowLeft className="h-4 w-4" /> Back to projects
        </Link>
        <EmptyState
          icon={AlertTriangle}
          title={error ? 'Could not load project' : 'Project not found'}
          description={error || 'This project may have been deleted or you no longer have access to it.'}
          action={
            error ? (
              <Button variant="secondary" onClick={loadProject}>
                Retry
              </Button>
            ) : (
              <Button as={Link} to="/projects" variant="secondary">
                Browse projects
              </Button>
            )
          }
        />
      </div>
    );
  }

  // ---- tab content -------------------------------------------------------
  const overview = (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Metadata */}
      <Card className="lg:col-span-2">
        <div className="border-b border-ink-700/60 px-5 py-3.5">
          <h3 className="section-title">Project metadata</h3>
        </div>
        <div className="grid gap-x-8 px-5 py-2 sm:grid-cols-2">
          <MetaRow icon={Boxes} label="Source type">
            {project.sourceType ? humanize(project.sourceType) : '—'}
          </MetaRow>
          <MetaRow icon={GitBranch} label="Repository">
            {project.repoUrl ? (
              <a href={project.repoUrl} target="_blank" rel="noreferrer" className="link break-all">
                {project.repoUrl}
                {project.githubBranch ? <span className="text-slate-500"> · {project.githubBranch}</span> : null}
              </a>
            ) : (
              '—'
            )}
          </MetaRow>
          <MetaRow icon={Folder} label="Files indexed">{counts.files ?? '—'}</MetaRow>
          <MetaRow icon={RouteIcon} label="Routes mapped">{counts.routeMaps ?? '—'}</MetaRow>
          <MetaRow icon={Database} label="Data models">{counts.dataModels ?? '—'}</MetaRow>
          <MetaRow icon={Radar} label="Scans run">{counts.scans ?? scans.length}</MetaRow>
          <MetaRow icon={User} label="Created by">
            {project.createdBy?.fullName || project.createdBy?.email || '—'}
            <span className="block text-xs text-slate-500">{formatDate(project.createdAt)}</span>
          </MetaRow>
          <MetaRow icon={Clock} label="Last imported">
            {project.lastImportedAt ? (
              <>
                {timeAgo(project.lastImportedAt)}
                <span className="block text-xs text-slate-500">{formatDate(project.lastImportedAt)}</span>
              </>
            ) : (
              '—'
            )}
          </MetaRow>
        </div>
        <div className="border-t border-ink-700/60 px-5 py-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-500">Detected stack</p>
          <StackBadge stack={project.detectedStack} />
        </div>
      </Card>

      {/* Risk score */}
      <Card className="flex flex-col">
        <div className="border-b border-ink-700/60 px-5 py-3.5">
          <h3 className="section-title flex items-center gap-2">
            <Gauge className="h-4 w-4 text-accent-400" /> Risk posture
          </h3>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-6">
          <div
            className="flex h-32 w-32 items-center justify-center rounded-full border-4"
            style={{ borderColor: riskColor(riskScore), boxShadow: `0 0 32px -8px ${riskColor(riskScore)}` }}
          >
            <div className="text-center">
              <div className="text-4xl font-bold text-slate-100">{riskScore ?? '—'}</div>
              <div className="text-[11px] uppercase tracking-wide text-slate-500">/ 100</div>
            </div>
          </div>
          <span
            className="badge mt-4"
            style={{ color: riskColor(riskScore), backgroundColor: `${riskColor(riskScore)}22` }}
          >
            {riskLabel(riskScore)} risk
          </span>
          <div className="mt-5 w-full border-t border-ink-700/60 pt-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Severity breakdown</p>
            <div className="mt-2">
              <SeverityStrip counts={severityCounts} />
            </div>
          </div>
        </div>
      </Card>

      {/* Weakest area + reasons */}
      <Card className="lg:col-span-2">
        <div className="border-b border-ink-700/60 px-5 py-3.5">
          <h3 className="section-title flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-accent-400" /> Weakest area
          </h3>
        </div>
        <div className="px-5 py-4">
          {weakestArea ? (
            <div className="mb-3 inline-flex items-center gap-2 rounded-lg bg-sev-high/10 px-3 py-2 text-sm font-medium text-orange-400 ring-1 ring-sev-high/30">
              <AlertTriangle className="h-4 w-4" />
              {humanize(weakestArea)}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No weakest area identified yet. Run a scan to analyze this project.</p>
          )}
          {reasons.length > 0 ? (
            <ul className="mt-1 space-y-1.5">
              {reasons.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-300">
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          ) : weakestArea && latestScan ? (
            <p className="text-sm text-slate-400">
              The most recent scan flagged this category as the highest concentration of risk. Open the scan for full details.
            </p>
          ) : null}
          {latestScan ? (
            <Link to={`/scans/${latestScan.id}`} className="link mt-3 inline-flex items-center gap-1 text-sm">
              View latest scan #{latestScan.scanNumber ?? ''} <ChevronRight className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
      </Card>

      {/* Recommended next action */}
      <Card>
        <div className="border-b border-ink-700/60 px-5 py-3.5">
          <h3 className="section-title flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-accent-400" /> Next action
          </h3>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-slate-300">{recommendation}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              icon={ShieldCheck}
              loading={scanBusy === 'FULL'}
              disabled={!canScan || !!scanBusy}
              onClick={() => runScan('FULL')}
            >
              Run full scan
            </Button>
            <Button as={Link} to={`/findings?projectId=${id}`} size="sm" variant="secondary">
              Triage findings
            </Button>
          </div>
        </div>
      </Card>

      {/* Top findings */}
      <Card className="lg:col-span-3">
        <div className="flex items-center justify-between border-b border-ink-700/60 px-5 py-3.5">
          <h3 className="section-title flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-accent-400" /> Top findings
          </h3>
          <Link to={`/findings?projectId=${id}`} className="link text-sm">
            View all
          </Link>
        </div>
        <div className="px-2 py-2 sm:px-3">
          {topFindings.length === 0 ? (
            <EmptyState
              className="border-0"
              icon={ShieldCheck}
              title="No findings to show"
              description="Run a scan to surface prioritized security findings for this project."
            />
          ) : (
            <ul className="divide-y divide-ink-700/60">
              {topFindings.map((f) => (
                <li key={f.id}>
                  <Link
                    to={`/findings/${f.id}`}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 transition hover:bg-ink-700/40"
                  >
                    <SeverityBadge severity={f.severity} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-100">{f.title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {humanize(f.category)}
                        {f.affectedFilePath ? <span className="text-slate-600"> · {f.affectedFilePath}</span> : null}
                      </p>
                    </div>
                    {f.status ? <FindingStatusBadge status={f.status} /> : null}
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );

  const scanColumns = [
    {
      key: 'scanNumber',
      header: '#',
      className: 'font-mono text-slate-400',
      render: (r) => `#${r.scanNumber ?? '—'}`,
    },
    { key: 'type', header: 'Type', render: (r) => <span className="text-slate-200">{humanize(r.type)}</span> },
    { key: 'status', header: 'Status', render: (r) => <ScanStatusBadge status={r.status} /> },
    {
      key: 'riskScore',
      header: 'Risk',
      render: (r) =>
        r.riskScore == null ? (
          <span className="text-slate-500">—</span>
        ) : (
          <span className="font-semibold" style={{ color: riskColor(r.riskScore) }}>
            {r.riskScore}
          </span>
        ),
    },
    {
      key: 'findings',
      header: 'Findings',
      className: 'text-slate-300',
      render: (r) => r._count?.findings ?? '—',
    },
    {
      key: 'finishedAt',
      header: 'Finished',
      className: 'text-slate-400',
      render: (r) => (r.finishedAt ? timeAgo(r.finishedAt) : r.status === 'RUNNING' ? 'In progress' : '—'),
    },
  ];

  const scansTab = (
    <Card>
      <div className="flex items-center justify-between border-b border-ink-700/60 px-5 py-3.5">
        <h3 className="section-title">Scan history</h3>
        <Button as={Link} to={`/scans?projectId=${id}`} size="sm" variant="ghost">
          Open in Scans
        </Button>
      </div>
      <div className="p-3">
        <DataTable
          columns={scanColumns}
          rows={scans}
          rowKey={(r) => r.id}
          loading={scansLoading}
          onRowClick={(r) => navigate(`/scans/${r.id}`)}
          empty={
            <EmptyState
              className="border-0"
              icon={Radar}
              title="No scans yet"
              description="Launch a scan to analyze this project for security findings."
              action={
                <Button
                  icon={ShieldCheck}
                  loading={scanBusy === 'FULL'}
                  disabled={!canScan || !!scanBusy}
                  onClick={() => runScan('FULL')}
                >
                  Run full scan
                </Button>
              }
            />
          }
        />
      </div>
    </Card>
  );

  const findingsTab = (
    <Card>
      <div className="flex items-center justify-between border-b border-ink-700/60 px-5 py-3.5">
        <h3 className="section-title">Recent findings</h3>
        <Link to={`/findings?projectId=${id}`} className="link text-sm">
          View all
        </Link>
      </div>
      <div className="px-2 py-2 sm:px-3">
        {findingsLoading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : findings.length === 0 ? (
          <EmptyState
            className="border-0"
            icon={ShieldCheck}
            title="No findings"
            description="No security findings have been recorded for this project yet."
          />
        ) : (
          <ul className="divide-y divide-ink-700/60">
            {findings.map((f) => (
              <li key={f.id}>
                <Link
                  to={`/findings/${f.id}`}
                  className="flex items-center gap-3 rounded-lg px-3 py-3 transition hover:bg-ink-700/40"
                >
                  <SeverityBadge severity={f.severity} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-100">{f.title}</p>
                    <p className="truncate text-xs text-slate-500">
                      {humanize(f.category)}
                      {f.affectedRoute ? (
                        <span className="text-slate-600">
                          {' '}
                          · {f.affectedRoute.method} {f.affectedRoute.path}
                        </span>
                      ) : f.affectedFilePath ? (
                        <span className="text-slate-600"> · {f.affectedFilePath}</span>
                      ) : null}
                    </p>
                  </div>
                  <FindingStatusBadge status={f.status} />
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb / back */}
      <Link to="/projects" className="link inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="h-4 w-4" /> Back to projects
      </Link>

      {/* Header */}
      <div className="card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="truncate text-2xl font-bold text-slate-100">{project.name}</h1>
              <span className={PROJECT_STATUS[project.status] || 'badge bg-ink-700 text-slate-300'}>
                {humanize(project.status)}
              </span>
            </div>
            {project.description ? (
              <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{project.description}</p>
            ) : null}
            <div className="mt-3">
              <StackBadge stack={project.detectedStack} />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              {riskScore != null ? (
                <span style={{ color: riskColor(riskScore) }}>Risk {riskScore} · {riskLabel(riskScore)}</span>
              ) : (
                'No risk score yet'
              )}
              {latestScan?.finishedAt ? <span> · Last scan {timeAgo(latestScan.finishedAt)}</span> : null}
            </p>
          </div>

          {/* Actions */}
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              icon={ShieldCheck}
              loading={scanBusy === 'FULL'}
              disabled={!canScan || !!scanBusy}
              onClick={() => runScan('FULL')}
            >
              Run full scan
            </Button>
            <Button
              variant="secondary"
              icon={Code2}
              loading={scanBusy === 'SAST'}
              disabled={!canScan || !!scanBusy}
              onClick={() => runScan('SAST')}
            >
              Run SAST
            </Button>
            <Button
              variant="secondary"
              icon={Lock}
              loading={scanBusy === 'AUTHZ'}
              disabled={!canScan || !!scanBusy}
              onClick={() => runScan('AUTHZ')}
            >
              Run authz scan
            </Button>
            <Button variant="ghost" icon={FileText} disabled={!project} onClick={() => setReportOpen(true)}>
              Generate report
            </Button>
          </div>
        </div>

        {isImporting ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-sev-info/10 px-3 py-2 text-sm text-blue-300 ring-1 ring-sev-info/30">
            <LoadingSpinner label="" />
            Import in progress — scanning will be available once the project is ready.
          </div>
        ) : null}
        {isArchived ? (
          <div className="mt-4 rounded-lg bg-ink-700/60 px-3 py-2 text-sm text-slate-400">
            This project is archived. Scans and reports may be limited.
          </div>
        ) : null}
        {project.status === 'FAILED' ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-sev-critical/10 px-3 py-2 text-sm text-red-300 ring-1 ring-sev-critical/30">
            <AlertTriangle className="h-4 w-4" />
            Import failed. Re-import the source before scanning.
          </div>
        ) : null}
      </div>

      {/* Quick links */}
      <div>
        <p className="section-title mb-2 flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent-400" /> Workspaces
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickLink
            to={`/projects/${id}/routes`}
            icon={RouteIcon}
            title="Route Map"
            desc="Endpoints, auth & ownership"
            count={counts.routeMaps}
          />
          <QuickLink
            to={`/projects/${id}/models`}
            icon={Database}
            title="Data Models"
            desc="Schemas & sensitive fields"
            count={counts.dataModels}
          />
          <QuickLink
            to={`/projects/${id}/test-lab`}
            icon={FlaskConical}
            title="Test Lab"
            desc="Generated security tests"
          />
          <QuickLink
            to={`/projects/${id}/patches`}
            icon={Wrench}
            title="Patch Center"
            desc="AI patch suggestions"
          />
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={TABS.map((t) =>
          t.key === 'scans'
            ? { ...t, count: counts.scans ?? scans.length }
            : t.key === 'findings'
            ? { ...t, count: counts.findings }
            : t
        )}
        active={tab}
        onChange={setTab}
      />

      <div>
        {tab === 'overview' && overview}
        {tab === 'scans' && scansTab}
        {tab === 'findings' && findingsTab}
      </div>

      {/* Generate report modal */}
      <Modal
        open={reportOpen}
        onClose={() => (reportBusy ? null : setReportOpen(false))}
        title="Generate report"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setReportOpen(false)} disabled={reportBusy}>
              Cancel
            </Button>
            <Button icon={FileText} loading={reportBusy} onClick={submitReport}>
              Generate
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-400">
            Export a security report for <span className="font-medium text-slate-200">{project.name}</span>.
            {latestScan ? (
              <span className="text-slate-500"> Based on latest scan #{latestScan.scanNumber ?? ''}.</span>
            ) : (
              <span className="text-slate-500"> No completed scan yet — the report will reflect current findings.</span>
            )}
          </p>
          <Select
            label="Format"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            options={REPORT_TYPES}
          />
        </div>
      </Modal>
    </div>
  );
}
