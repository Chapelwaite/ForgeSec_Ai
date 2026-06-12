import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  FileJson,
  FileCode,
  Table as TableIcon,
  Download,
  Trash2,
  Plus,
  RefreshCw,
  FolderGit2,
  Loader2,
} from 'lucide-react';

import { reportsApi, downloadReport } from '../api/reportsApi';
import { projectsApi } from '../api/projectsApi';
import { scansApi } from '../api/scansApi';
import { errMsg } from '../api/axios';
import { useToast } from '../hooks/useToast';
import { usePolling } from '../hooks/usePolling';

import Button from '../components/ui/Button';
import Card, { CardBody } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import DataTable from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/LoadingSpinner';
import StatCard from '../components/dashboard/StatCard';

import { formatDate, timeAgo } from '../utils/formatDate';

const REPORT_TYPES = [
  { value: 'PDF', label: 'PDF — formatted report' },
  { value: 'JSON', label: 'JSON — raw structured data' },
  { value: 'SARIF', label: 'SARIF — static analysis interchange' },
  { value: 'CSV', label: 'CSV — spreadsheet export' },
];

const TYPE_META = {
  PDF: { icon: FileText, tone: 'red', label: 'PDF' },
  JSON: { icon: FileJson, tone: 'accent', label: 'JSON' },
  SARIF: { icon: FileCode, tone: 'blue', label: 'SARIF' },
  CSV: { icon: TableIcon, tone: 'green', label: 'CSV' },
};

const STATUS_META = {
  GENERATING: { tone: 'yellow', label: 'Generating' },
  READY: { tone: 'green', label: 'Ready' },
  FAILED: { tone: 'red', label: 'Failed' },
};

function TypeBadge({ type }) {
  const meta = TYPE_META[type] || { icon: FileText, tone: 'neutral', label: type };
  const Icon = meta.icon;
  return (
    <Badge tone={meta.tone}>
      <span className="inline-flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5" />
        {meta.label}
      </span>
    </Badge>
  );
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { tone: 'neutral', label: status };
  return (
    <Badge tone={meta.tone}>
      <span className="inline-flex items-center gap-1.5">
        {status === 'GENERATING' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {meta.label}
      </span>
    </Badge>
  );
}

export default function Reports() {
  const toast = useToast();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Generate modal state
  const [genOpen, setGenOpen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [scanId, setScanId] = useState('');
  const [reportType, setReportType] = useState('PDF');
  const [scans, setScans] = useState([]);
  const [scansLoading, setScansLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  // Delete state
  const [toDelete, setToDelete] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      const data = await reportsApi.list({});
      setReports(data.reports || []);
      setLoadError(null);
    } catch (e) {
      setLoadError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const hasGenerating = useMemo(
    () => reports.some((r) => r.status === 'GENERATING'),
    [reports]
  );

  // Poll while any report is generating
  usePolling(loadReports, 3000, hasGenerating);

  // ---- Generate modal helpers ----
  const openGenerate = useCallback(async () => {
    setGenOpen(true);
    setProjectId('');
    setScanId('');
    setReportType('PDF');
    setScans([]);
    if (projects.length === 0) {
      setProjectsLoading(true);
      try {
        const data = await projectsApi.list({});
        setProjects(data.projects || []);
      } catch (e) {
        toast.error(errMsg(e));
      } finally {
        setProjectsLoading(false);
      }
    }
  }, [projects.length, toast]);

  // Load scans whenever a project is chosen
  useEffect(() => {
    let cancelled = false;
    if (!projectId) {
      setScans([]);
      setScanId('');
      return;
    }
    setScansLoading(true);
    setScanId('');
    (async () => {
      try {
        const data = await scansApi.list({ projectId });
        if (!cancelled) setScans(data.scans || []);
      } catch (e) {
        if (!cancelled) {
          setScans([]);
          toast.error(errMsg(e));
        }
      } finally {
        if (!cancelled) setScansLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, toast]);

  const projectOptions = useMemo(
    () => projects.map((p) => ({ value: p.id, label: p.name })),
    [projects]
  );

  const scanOptions = useMemo(
    () =>
      scans.map((s) => ({
        value: s.id,
        label: `#${s.scanNumber} · ${s.type} · ${s.status}${
          s.riskScore != null ? ` · risk ${s.riskScore}` : ''
        }`,
      })),
    [scans]
  );

  const handleCreate = useCallback(async () => {
    if (!projectId) {
      toast.error('Please select a project.');
      return;
    }
    setCreating(true);
    try {
      await reportsApi.create({
        projectId,
        scanId: scanId || undefined,
        type: reportType,
      });
      toast.success('Report generation started.');
      setGenOpen(false);
      await loadReports();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setCreating(false);
    }
  }, [projectId, scanId, reportType, toast, loadReports]);

  // ---- Download ----
  const handleDownload = useCallback(
    (report) => {
      try {
        downloadReport(report);
      } catch (e) {
        toast.error(errMsg(e));
      }
    },
    [toast]
  );

  // ---- Delete ----
  const askDelete = useCallback((report) => {
    setToDelete(report);
    setDeleteOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!toDelete) return;
    try {
      await reportsApi.remove(toDelete.id);
      toast.success('Report deleted.');
      setReports((prev) => prev.filter((r) => r.id !== toDelete.id));
    } catch (e) {
      toast.error(errMsg(e));
      throw e; // keep dialog feedback consistent
    } finally {
      setToDelete(null);
    }
  }, [toDelete, toast]);

  // ---- Stats ----
  const stats = useMemo(() => {
    const total = reports.length;
    const ready = reports.filter((r) => r.status === 'READY').length;
    const generating = reports.filter((r) => r.status === 'GENERATING').length;
    const failed = reports.filter((r) => r.status === 'FAILED').length;
    return { total, ready, generating, failed };
  }, [reports]);

  const columns = useMemo(
    () => [
      {
        key: 'type',
        header: 'Type',
        render: (r) => <TypeBadge type={r.type} />,
      },
      {
        key: 'project',
        header: 'Project',
        render: (r) =>
          r.project ? (
            <Link
              to={`/projects/${r.project.id}`}
              className="link inline-flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <FolderGit2 className="h-3.5 w-3.5 opacity-70" />
              {r.project.name}
            </Link>
          ) : (
            <span className="text-slate-500">—</span>
          ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (r) => <StatusBadge status={r.status} />,
      },
      {
        key: 'createdAt',
        header: 'Created',
        render: (r) => (
          <span className="text-slate-400" title={formatDate(r.createdAt)}>
            {timeAgo(r.createdAt)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: '',
        className: 'text-right',
        render: (r) => (
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={Download}
              disabled={r.status !== 'READY'}
              title={
                r.status === 'READY'
                  ? 'Download report'
                  : 'Report not ready to download'
              }
              onClick={(e) => {
                e.stopPropagation();
                handleDownload(r);
              }}
            >
              Download
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={Trash2}
              title="Delete report"
              onClick={(e) => {
                e.stopPropagation();
                askDelete(r);
              }}
            />
          </div>
        ),
      },
    ],
    [handleDownload, askDelete]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="section-title">Reports</h1>
          <p className="mt-1 text-sm text-slate-400">
            Generate and download security reports across your projects and scans.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={RefreshCw}
            onClick={loadReports}
            title="Refresh"
          >
            Refresh
          </Button>
          <Button variant="primary" icon={Plus} onClick={openGenerate}>
            Generate report
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="stat-grid">
        <StatCard
          title="Total reports"
          value={loading ? '—' : stats.total}
          icon={FileText}
          tone="accent"
        />
        <StatCard
          title="Ready"
          value={loading ? '—' : stats.ready}
          icon={Download}
          tone="green"
          helper="Available to download"
        />
        <StatCard
          title="Generating"
          value={loading ? '—' : stats.generating}
          icon={Loader2}
          tone="yellow"
          helper={stats.generating > 0 ? 'Auto-refreshing…' : 'None in progress'}
        />
        <StatCard
          title="Failed"
          value={loading ? '—' : stats.failed}
          icon={Trash2}
          tone="red"
        />
      </div>

      {/* Content */}
      <Card>
        <CardBody>
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : loadError ? (
            <EmptyState
              icon={FileText}
              title="Couldn’t load reports"
              description={loadError}
              action={
                <Button variant="secondary" icon={RefreshCw} onClick={loadReports}>
                  Try again
                </Button>
              }
            />
          ) : reports.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No reports yet"
              description="Generate your first security report from a project or scan to share findings and track remediation."
              action={
                <Button variant="primary" icon={Plus} onClick={openGenerate}>
                  Generate report
                </Button>
              }
            />
          ) : (
            <DataTable
              columns={columns}
              rows={reports}
              rowKey="id"
              empty="No reports found."
            />
          )}
        </CardBody>
      </Card>

      {/* Generate modal */}
      <Modal
        open={genOpen}
        onClose={() => !creating && setGenOpen(false)}
        title="Generate report"
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setGenOpen(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={FileText}
              loading={creating}
              disabled={creating || !projectId || projectsLoading}
              onClick={handleCreate}
            >
              Generate
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {projectsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : projects.length === 0 ? (
            <EmptyState
              icon={FolderGit2}
              title="No projects available"
              description="Create or import a project before generating a report."
              action={
                <Button as={Link} to="/projects" variant="secondary">
                  Go to projects
                </Button>
              }
            />
          ) : (
            <>
              <Select
                label="Project"
                placeholder="Select a project…"
                options={projectOptions}
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              />

              <div>
                <Select
                  label="Scan (optional)"
                  placeholder={
                    !projectId
                      ? 'Select a project first'
                      : scansLoading
                      ? 'Loading scans…'
                      : scanOptions.length === 0
                      ? 'No scans for this project'
                      : 'Whole project (no specific scan)'
                  }
                  options={scanOptions}
                  value={scanId}
                  onChange={(e) => setScanId(e.target.value)}
                  disabled={!projectId || scansLoading || scanOptions.length === 0}
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Leave empty to report on the latest state of the entire project.
                </p>
              </div>

              <Select
                label="Format"
                options={REPORT_TYPES}
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
              />
            </>
          )}
        </div>
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setToDelete(null);
        }}
        onConfirm={handleDelete}
        title="Delete report"
        description={
          toDelete
            ? `Delete this ${toDelete.type} report${
                toDelete.project ? ` for “${toDelete.project.name}”` : ''
              }? This action cannot be undone.`
            : 'Delete this report?'
        }
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
