import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  FolderGit2,
  Github,
  FileArchive,
  FlaskConical,
  PencilRuler,
  MoreVertical,
  Archive,
  Trash2,
  ShieldAlert,
  FileCode2,
  Route,
  Clock,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import { errMsg } from '../api/axios';
import { projectsApi } from '../api/projectsApi';

import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/LoadingSpinner';
import StackBadge from '../components/projects/StackBadge';

import { PROJECT_STATUS, humanize } from '../utils/statusColor';
import { riskColor, riskLabel } from '../utils/riskScore';
import { timeAgo } from '../utils/formatDate';

// ---- Source type metadata -------------------------------------------------

const SOURCE_META = {
  ZIP_UPLOAD: { label: 'ZIP Upload', icon: FileArchive },
  GITHUB: { label: 'GitHub', icon: Github },
  SAMPLE_TARGET: { label: 'Sample Target', icon: FlaskConical },
  MANUAL: { label: 'Manual', icon: PencilRuler },
};

const SOURCE_OPTIONS = [
  { value: 'ZIP_UPLOAD', label: 'ZIP Upload' },
  { value: 'GITHUB', label: 'GitHub' },
  { value: 'SAMPLE_TARGET', label: 'Sample Target' },
  { value: 'MANUAL', label: 'Manual' },
];

const STATUS_OPTIONS = [
  { value: 'IMPORTING', label: 'Importing' },
  { value: 'READY', label: 'Ready' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'ARCHIVED', label: 'Archived' },
];

// ---- Inline helpers -------------------------------------------------------

function SourceChip({ sourceType }) {
  const meta = SOURCE_META[sourceType] || { label: humanize(sourceType), icon: PencilRuler };
  const Icon = meta.icon;
  return (
    <span className="badge bg-ink-700 text-slate-300">
      <Icon className="h-3 w-3" />
      {meta.label}
    </span>
  );
}

function StatusBadge({ status }) {
  const cls = PROJECT_STATUS[status] || 'badge bg-ink-600 text-slate-400';
  return <span className={cls}>{humanize(status)}</span>;
}

function RiskMeter({ score }) {
  const color = riskColor(score);
  const has = score != null;
  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-flex h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <div className="leading-tight">
        <div className="text-sm font-semibold" style={{ color }}>
          {has ? Math.round(score) : '—'}
          <span className="text-[10px] font-normal text-slate-500">{has ? '/100' : ''}</span>
        </div>
        <div className="text-[10px] uppercase tracking-wide text-slate-500">{riskLabel(score)}</div>
      </div>
    </div>
  );
}

function SeverityPill({ tone, label, count }) {
  const tones = {
    critical: 'bg-sev-critical/15 text-red-400 ring-sev-critical/30',
    high: 'bg-orange-500/15 text-orange-400 ring-orange-500/30',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ${tones[tone]}`}
      title={`${count} ${label}`}
    >
      <span className="font-semibold">{count}</span>
      <span className="text-[10px] uppercase tracking-wide opacity-80">{label}</span>
    </span>
  );
}

// Dropdown "..." menu for a project card.
function CardMenu({ project, canDelete, onArchive, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const isArchived = project.status === 'ARCHIVED';

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn-ghost btn-sm !px-2"
        aria-label="Project actions"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 w-44 overflow-hidden rounded-lg border border-ink-700 bg-ink-900 py-1 shadow-xl shadow-black/40"
        >
          <button
            type="button"
            role="menuitem"
            disabled={isArchived}
            onClick={() => {
              setOpen(false);
              onArchive(project);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-300 hover:bg-ink-700/60 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Archive className="h-4 w-4" />
            {isArchived ? 'Archived' : 'Archive'}
          </button>
          {canDelete ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDelete(project);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-400 hover:bg-sev-critical/10"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <div
              className="flex cursor-not-allowed items-center gap-2 px-3 py-2 text-sm text-slate-600"
              title="Only the workspace owner can delete projects"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function ProjectCard({ project, canDelete, onArchive, onDelete }) {
  const sev = project.severityCounts || {};
  const counts = project._count || {};
  const isArchived = project.status === 'ARCHIVED';

  return (
    <div className={`card card-hover flex flex-col gap-4 p-4 ${isArchived ? 'opacity-75' : ''}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            to={`/projects/${project.id}`}
            className="link block truncate text-base font-semibold text-slate-100 hover:text-accent-400"
            title={project.name}
          >
            {project.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <StatusBadge status={project.status} />
            <SourceChip sourceType={project.sourceType} />
          </div>
        </div>
        <CardMenu
          project={project}
          canDelete={canDelete}
          onArchive={onArchive}
          onDelete={onDelete}
        />
      </div>

      {project.description ? (
        <p className="line-clamp-2 text-sm text-slate-400">{project.description}</p>
      ) : null}

      <StackBadge stack={project.detectedStack} />

      {/* Risk + severities */}
      <div className="flex items-center justify-between gap-3 border-t border-ink-700/70 pt-3">
        <RiskMeter score={project.riskScore} />
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <SeverityPill tone="critical" label="Crit" count={sev.CRITICAL || 0} />
          <SeverityPill tone="high" label="High" count={sev.HIGH || 0} />
        </div>
      </div>

      {project.weakestArea ? (
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <ShieldAlert className="h-3.5 w-3.5 text-sev-medium" />
          <span className="text-slate-500">Weakest:</span>
          <span className="font-medium text-slate-300">{humanize(project.weakestArea)}</span>
        </div>
      ) : null}

      {/* Footer meta */}
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-700/70 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1" title="Files">
          <FileCode2 className="h-3.5 w-3.5" />
          {counts.findings ?? 0} findings
        </span>
        <span className="inline-flex items-center gap-1" title="Route maps">
          <Route className="h-3.5 w-3.5" />
          {counts.routeMaps ?? 0} routes
        </span>
        <span className="inline-flex items-center gap-1" title="Scans">
          <RefreshCw className="h-3.5 w-3.5" />
          {counts.scans ?? 0} scans
        </span>
        <span className="ml-auto inline-flex items-center gap-1" title="Last scan">
          <Clock className="h-3.5 w-3.5" />
          {project.lastScanAt ? timeAgo(project.lastScanAt) : 'Never scanned'}
        </span>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="card flex flex-col gap-4 p-4">
      <div className="flex items-start justify-between">
        <div className="w-full space-y-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-1/2" />
      <div className="flex items-center justify-between border-t border-ink-700/70 pt-3">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-6 w-24" />
      </div>
      <div className="border-t border-ink-700/70 pt-3">
        <Skeleton className="h-4 w-full" />
      </div>
    </div>
  );
}

// ---- Page -----------------------------------------------------------------

export default function Projects() {
  const { role } = useAuth();
  const toast = useToast();
  const canDelete = role === 'OWNER';

  const [search, setSearch] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [status, setStatus] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [archiveTarget, setArchiveTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (debouncedSearch) params.search = debouncedSearch;
      if (sourceType) params.sourceType = sourceType;
      if (status) params.status = status;
      const data = await projectsApi.list(params);
      setProjects(Array.isArray(data?.projects) ? data.projects : []);
    } catch (e) {
      setError(errMsg(e));
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sourceType, status]);

  useEffect(() => {
    load();
  }, [load]);

  const hasFilters = Boolean(debouncedSearch || sourceType || status);

  const clearFilters = () => {
    setSearch('');
    setSourceType('');
    setStatus('');
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await projectsApi.archive(archiveTarget.id);
      toast.success(`Archived "${archiveTarget.name}"`);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
      throw e; // keep dialog open on failure
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await projectsApi.remove(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
      throw e;
    }
  };

  const importBtn = (
    <Button as={Link} to="/projects/import" icon={Plus}>
      Import project
    </Button>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="section-title flex items-center gap-2 text-xl">
            <FolderGit2 className="h-5 w-5 text-accent-400" />
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Import, scan and triage your application security targets.
          </p>
        </div>
        {importBtn}
      </div>

      {/* Filters */}
      <div className="panel grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto]">
        <Input
          icon={Search}
          placeholder="Search projects…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search projects"
        />
        <Select
          value={sourceType}
          onChange={(e) => setSourceType(e.target.value)}
          options={SOURCE_OPTIONS}
          placeholder="All sources"
          aria-label="Filter by source type"
        />
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={STATUS_OPTIONS}
          placeholder="All statuses"
          aria-label="Filter by status"
        />
        <Button
          variant="secondary"
          onClick={clearFilters}
          disabled={!hasFilters}
          className="justify-center"
        >
          Clear
        </Button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="rounded-full bg-sev-critical/10 p-3 text-red-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-200">Couldn&apos;t load projects</h3>
            <p className="mt-1 text-sm text-slate-400">{error}</p>
          </div>
          <Button variant="secondary" icon={RefreshCw} onClick={load}>
            Retry
          </Button>
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={hasFilters ? Search : FolderGit2}
          title={hasFilters ? 'No matching projects' : 'No projects yet'}
          description={
            hasFilters
              ? 'Try adjusting your search or filters to find what you are looking for.'
              : 'Import a codebase from GitHub, a ZIP upload, or spin up a sample target to start scanning for vulnerabilities.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button as={Link} to="/projects/import" icon={Plus}>
                Import project
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              canDelete={canDelete}
              onArchive={setArchiveTarget}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      {/* Archive confirm */}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive project?"
        description={
          archiveTarget
            ? `"${archiveTarget.name}" will be archived and hidden from active views. You can still access its history.`
            : ''
        }
        confirmLabel="Archive"
      />

      {/* Delete confirm (OWNER only) */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete project?"
        description={
          deleteTarget
            ? `This permanently deletes "${deleteTarget.name}" along with all of its scans, findings, routes and reports. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete permanently"
        danger
      />
    </div>
  );
}
