import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Route as RouteIcon,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  Search,
  Check,
  X,
  ShieldCheck,
  ShieldOff,
  FolderGit2,
  Network,
} from 'lucide-react';

import { useToast } from '../hooks/useToast';
import { projectsApi } from '../api/projectsApi';
import { routeMapApi } from '../api/routeMapApi';
import { errMsg } from '../api/axios';

import Button from '../components/ui/Button';
import Card, { CardBody } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import DataTable from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/LoadingSpinner';
import RouteRiskBadge from '../components/routes/RouteRiskBadge';

const METHOD_TONE = {
  GET: 'blue',
  HEAD: 'blue',
  OPTIONS: 'neutral',
  POST: 'green',
  PUT: 'yellow',
  PATCH: 'yellow',
  DELETE: 'red',
};

/** Inline yes/no evidence indicator. */
function EvidenceCell({ ok, title }) {
  if (ok) {
    return (
      <span
        className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sev-low/15 text-green-400 ring-1 ring-sev-low/30"
        title={title || 'Present'}
      >
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-700/40 text-slate-500 ring-1 ring-slate-700/60"
      title={title || 'Not detected'}
    >
      <X className="h-3.5 w-3.5" />
    </span>
  );
}

/** Middleware chips, truncated with overflow count. */
function MiddlewareChips({ middleware = [] }) {
  if (!middleware.length) {
    return <span className="text-slate-600">—</span>;
  }
  const shown = middleware.slice(0, 3);
  const rest = middleware.length - shown.length;
  return (
    <div className="flex flex-wrap gap-1">
      {shown.map((m, i) => (
        <span
          key={`${m}-${i}`}
          className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300 ring-1 ring-white/5"
          title={m}
        >
          {m}
        </span>
      ))}
      {rest > 0 ? (
        <span
          className="rounded bg-ink-800 px-1.5 py-0.5 text-[11px] text-slate-400 ring-1 ring-white/5"
          title={middleware.slice(3).join(', ')}
        >
          +{rest}
        </span>
      ) : null}
    </div>
  );
}

function StatPill({ icon: Icon, label, value, tone = 'neutral' }) {
  const toneClasses = {
    neutral: 'text-slate-300',
    accent: 'text-accent-400',
    warn: 'text-orange-400',
  };
  return (
    <div className="flex items-center gap-2 rounded-lg bg-ink-900/60 px-3 py-2 ring-1 ring-white/5">
      <Icon className={`h-4 w-4 ${toneClasses[tone] || toneClasses.neutral}`} />
      <span className="text-sm text-slate-400">{label}</span>
      <span className={`text-sm font-semibold tabular-nums ${toneClasses[tone] || toneClasses.neutral}`}>
        {value}
      </span>
    </div>
  );
}

export default function RouteMap() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [project, setProject] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');

  const fetchData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const [projData, routeData] = await Promise.all([
          projectsApi.get(id),
          routeMapApi.list(id),
        ]);
        setProject(projData?.project || null);
        setRoutes(routeData?.routes || []);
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
    [id, toast]
  );

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const flaggedCount = useMemo(
    () => routes.filter((r) => (r.riskFlags?.length || 0) > 0).length,
    [routes]
  );

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter((r) => {
      const path = (r.path || '').toLowerCase();
      const method = (r.method || '').toLowerCase();
      const file = (r.filePath || '').toLowerCase();
      const handler = (r.handlerName || '').toLowerCase();
      return (
        path.includes(q) ||
        method.includes(q) ||
        file.includes(q) ||
        handler.includes(q)
      );
    });
  }, [routes, query]);

  const columns = useMemo(
    () => [
      {
        key: 'method',
        header: 'Method',
        render: (r) => {
          const risky = (r.riskFlags?.length || 0) > 0;
          return (
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-6 w-1 rounded-full ${
                  risky ? 'bg-sev-high' : 'bg-transparent'
                }`}
                aria-hidden="true"
              />
              <Badge tone={METHOD_TONE[r.method] || 'neutral'}>
                {r.method || '—'}
              </Badge>
            </div>
          );
        },
      },
      {
        key: 'path',
        header: 'Path',
        render: (r) => (
          <span className="font-mono text-[13px] text-slate-100" title={r.path}>
            {r.path || '—'}
          </span>
        ),
      },
      {
        key: 'file',
        header: 'File',
        render: (r) =>
          r.filePath ? (
            <span
              className="font-mono text-[11px] text-slate-400"
              title={r.filePath}
            >
              {r.filePath}
            </span>
          ) : (
            <span className="text-slate-600">—</span>
          ),
      },
      {
        key: 'handler',
        header: 'Handler',
        render: (r) => {
          const handler = r.handlerName || '';
          const controller = r.controllerName || '';
          if (!handler && !controller) {
            return <span className="text-slate-600">—</span>;
          }
          return (
            <div className="min-w-0">
              <div className="truncate font-mono text-[12px] text-slate-200">
                {handler || '—'}
              </div>
              {controller ? (
                <div className="truncate text-[11px] text-slate-500">
                  {controller}
                </div>
              ) : null}
            </div>
          );
        },
      },
      {
        key: 'middleware',
        header: 'Middleware',
        render: (r) => <MiddlewareChips middleware={r.middleware} />,
      },
      {
        key: 'auth',
        header: 'Auth',
        className: 'text-center',
        headerClassName: 'text-center',
        render: (r) => (
          <EvidenceCell
            ok={!!r.authEvidence?.hasAuth}
            title={
              r.authEvidence?.hasAuth ? 'Auth evidence found' : 'No auth evidence'
            }
          />
        ),
      },
      {
        key: 'role',
        header: 'Role',
        className: 'text-center',
        headerClassName: 'text-center',
        render: (r) => (
          <EvidenceCell
            ok={!!r.roleEvidence?.hasRole}
            title={
              r.roleEvidence?.hasRole
                ? 'Role check found'
                : 'No role check evidence'
            }
          />
        ),
      },
      {
        key: 'ownership',
        header: 'Ownership',
        className: 'text-center',
        headerClassName: 'text-center',
        render: (r) => (
          <EvidenceCell
            ok={!!r.ownershipEvidence?.hasOwnership}
            title={
              r.ownershipEvidence?.hasOwnership
                ? 'Ownership check found'
                : 'No ownership check evidence'
            }
          />
        ),
      },
      {
        key: 'risk',
        header: 'Risk flags',
        render: (r) => <RouteRiskBadge flags={r.riskFlags || []} />,
      },
    ],
    []
  );

  // ---- Loading skeleton ----
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
        <Card>
          <CardBody>
            <DataTable columns={columns} rows={[]} loading />
          </CardBody>
        </Card>
      </div>
    );
  }

  // ---- Error state ----
  if (error) {
    return (
      <div className="space-y-6">
        <Link
          to={`/projects/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to project
        </Link>
        <Card>
          <CardBody>
            <EmptyState
              icon={AlertCircle}
              title="Couldn't load the route map"
              description={error}
              action={
                <Button
                  variant="primary"
                  size="sm"
                  icon={RefreshCw}
                  onClick={() => fetchData()}
                >
                  Try again
                </Button>
              }
            />
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          to={`/projects/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to project
        </Link>

        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="section-title flex items-center gap-2">
              <Network className="h-6 w-6 shrink-0 text-accent-400" />
              <span className="truncate">
                Route map
                {project?.name ? (
                  <span className="text-slate-400"> — {project.name}</span>
                ) : null}
              </span>
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Discovered HTTP routes with authorization, role and ownership
              evidence inferred from the codebase.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              as={Link}
              to={`/projects/${id}`}
              variant="ghost"
              size="sm"
              icon={FolderGit2}
            >
              Project
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={refreshing}
              onClick={() => fetchData({ silent: true })}
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatPill
          icon={RouteIcon}
          label="Total routes"
          value={routes.length}
          tone="accent"
        />
        <StatPill
          icon={flaggedCount > 0 ? AlertTriangle : ShieldCheck}
          label="With risk flags"
          value={flaggedCount}
          tone={flaggedCount > 0 ? 'warn' : 'neutral'}
        />
        <StatPill
          icon={ShieldOff}
          label="Clean routes"
          value={routes.length - flaggedCount}
          tone="neutral"
        />
      </div>

      {/* Search + table */}
      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-sm">
              <Input
                icon={Search}
                placeholder="Filter by path, method, file or handler…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Filter routes"
              />
            </div>
            <div className="text-xs text-slate-500">
              Showing{' '}
              <span className="font-semibold text-slate-300">
                {filteredRoutes.length}
              </span>{' '}
              of <span className="text-slate-400">{routes.length}</span> routes
            </div>
          </div>

          {routes.length === 0 ? (
            <EmptyState
              icon={Network}
              title="No routes mapped yet"
              description="This project has no discovered routes. Import the source and run a scan to build the route map."
              action={
                <Button
                  as={Link}
                  to={`/projects/${id}`}
                  variant="primary"
                  size="sm"
                  icon={FolderGit2}
                >
                  Open project
                </Button>
              }
            />
          ) : filteredRoutes.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No routes match your search"
              description="Try a different path, method or file name."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setQuery('')}
                >
                  Clear search
                </Button>
              }
            />
          ) : (
            <DataTable
              columns={columns}
              rows={filteredRoutes}
              rowKey={(r) => r.id}
              empty="No routes found."
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
