import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  RefreshCw,
  FolderGit2,
  AlertCircle,
  Radar,
  Filter,
} from 'lucide-react';

import { useToast } from '../hooks/useToast';
import { usePolling } from '../hooks/usePolling';
import { scansApi } from '../api/scansApi';
import { errMsg } from '../api/axios';

import Button from '../components/ui/Button';
import Card, { CardBody } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Select from '../components/ui/Select';
import DataTable from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import ScanStatusBadge from '../components/scans/ScanStatusBadge';
import { timeAgo } from '../utils/formatDate';
import { formatDuration } from '../utils/formatDuration';
import { humanize } from '../utils/statusColor';
import { riskColor } from '../utils/riskScore';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'QUEUED', label: 'Queued' },
  { value: 'RUNNING', label: 'Running' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'FULL', label: 'Full' },
  { value: 'SAST', label: 'SAST' },
  { value: 'DAST', label: 'DAST' },
  { value: 'IAST', label: 'IAST' },
  { value: 'DEPENDENCY', label: 'Dependency' },
  { value: 'CONFIG', label: 'Config' },
  { value: 'AUTHZ', label: 'AuthZ' },
];

const TYPE_TONE = {
  FULL: 'accent',
  SAST: 'blue',
  DAST: 'yellow',
  IAST: 'green',
  DEPENDENCY: 'neutral',
  CONFIG: 'neutral',
  AUTHZ: 'red',
};

const ACTIVE_STATUSES = new Set(['RUNNING', 'QUEUED']);

function RiskScore({ value }) {
  if (value === null || value === undefined) {
    return <span className="text-slate-500">—</span>;
  }
  const color = riskColor(value);
  return (
    <span className="font-semibold tabular-nums" style={{ color }}>
      {Math.round(value)}
    </span>
  );
}

export default function Scans() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const status = searchParams.get('status') || '';
  const type = searchParams.get('type') || '';

  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const setFilter = useCallback(
    (key, value) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set(key, value);
      else next.delete(key);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const fetchScans = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const params = {};
        if (status) params.status = status;
        if (type) params.type = type;
        const data = await scansApi.list(params);
        setScans(data?.scans || []);
        setError(null);
      } catch (e) {
        const msg = errMsg(e);
        setError(msg);
        if (silent) toast.error(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status, type, toast]
  );

  useEffect(() => {
    fetchScans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, type]);

  const hasActive = useMemo(
    () => scans.some((s) => ACTIVE_STATUSES.has(s.status)),
    [scans]
  );

  // Poll while any scan is RUNNING/QUEUED.
  usePolling(() => fetchScans({ silent: true }), 3000, hasActive && !loading);

  const handleManualRefresh = useCallback(() => {
    fetchScans({ silent: true });
  }, [fetchScans]);

  const columns = useMemo(
    () => [
      {
        key: 'project',
        header: 'Project',
        render: (s) => (
          <div className="flex items-center gap-2 min-w-0">
            <FolderGit2 className="h-4 w-4 text-slate-500 shrink-0" />
            <div className="min-w-0">
              <div className="font-medium text-slate-100 truncate">
                {s.project?.name || 'Unknown project'}
              </div>
              <div className="text-xs text-slate-500">
                Scan #{s.scanNumber}
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Type',
        render: (s) => (
          <Badge tone={TYPE_TONE[s.type] || 'neutral'}>{s.type}</Badge>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (s) => <ScanStatusBadge status={s.status} />,
      },
      {
        key: 'risk',
        header: 'Risk',
        className: 'text-center',
        render: (s) => <RiskScore value={s.riskScore} />,
      },
      {
        key: 'weakestArea',
        header: 'Weakest area',
        render: (s) =>
          s.weakestArea ? (
            <span className="text-slate-300">{humanize(s.weakestArea)}</span>
          ) : (
            <span className="text-slate-500">—</span>
          ),
      },
      {
        key: 'started',
        header: 'Started',
        render: (s) =>
          s.startedAt ? (
            <span className="text-slate-400" title={s.startedAt}>
              {timeAgo(s.startedAt)}
            </span>
          ) : (
            <span className="text-slate-500">—</span>
          ),
      },
      {
        key: 'duration',
        header: 'Duration',
        render: (s) => (
          <span className="text-slate-400 tabular-nums">
            {formatDuration(s.startedAt, s.finishedAt)}
          </span>
        ),
      },
      {
        key: 'findings',
        header: 'Findings',
        className: 'text-center',
        render: (s) => (
          <span className="tabular-nums text-slate-300">
            {s._count?.findings ?? 0}
          </span>
        ),
      },
      {
        key: 'createdBy',
        header: 'Created by',
        render: (s) => (
          <span className="text-slate-400">
            {s.createdBy?.fullName || '—'}
          </span>
        ),
      },
    ],
    []
  );

  const activeCount = scans.filter((s) => ACTIVE_STATUSES.has(s.status)).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="section-title flex items-center gap-2">
            <Radar className="h-6 w-6 text-accent-400" />
            Scans
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Security scan runs across all projects. Scans are started from a{' '}
            <Link to="/projects" className="link">
              project
            </Link>
            .
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasActive && (
            <Badge tone="accent">
              <span className="inline-flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-400" />
                </span>
                {activeCount} active
              </span>
            </Badge>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={handleManualRefresh}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardBody>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-2 text-sm text-slate-400 lg:col-span-2">
              <Filter className="h-4 w-4 text-slate-500" />
              <span>Filter the scan history below.</span>
            </div>
            <Select
              label="Status"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(e) => setFilter('status', e.target.value)}
            />
            <Select
              label="Type"
              options={TYPE_OPTIONS}
              value={type}
              onChange={(e) => setFilter('type', e.target.value)}
            />
          </div>
        </CardBody>
      </Card>

      {/* Content */}
      {error && !loading ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={AlertCircle}
              title="Couldn't load scans"
              description={error}
              action={
                <Button
                  variant="primary"
                  size="sm"
                  icon={RefreshCw}
                  onClick={() => fetchScans()}
                >
                  Try again
                </Button>
              }
            />
          </CardBody>
        </Card>
      ) : !loading && scans.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={Activity}
              title={
                status || type
                  ? 'No scans match these filters'
                  : 'No scans yet'
              }
              description={
                status || type
                  ? 'Try adjusting or clearing the filters to see more scan runs.'
                  : 'Scans are started from a project. Open a project and launch a scan to get started.'
              }
              action={
                status || type ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSearchParams({}, { replace: true })}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Button
                    as={Link}
                    to="/projects"
                    variant="primary"
                    size="sm"
                    icon={FolderGit2}
                  >
                    Go to projects
                  </Button>
                )
              }
            />
          </CardBody>
        </Card>
      ) : (
        <div className="table-wrap">
          <DataTable
            columns={columns}
            rows={scans}
            rowKey="id"
            loading={loading}
            onRowClick={(s) => navigate(`/scans/${s.id}`)}
            empty="No scans found."
          />
        </div>
      )}
    </div>
  );
}
