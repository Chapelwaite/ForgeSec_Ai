import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderGit2,
  ScanLine,
  Bug,
  ShieldAlert,
  Flame,
  Gauge,
  Plus,
  RefreshCw,
  Activity,
  ArrowRight,
  AlertTriangle,
  TrendingUp,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Area,
  AreaChart,
} from 'recharts';

import { workspaceApi } from '../api/workspaceApi';
import { errMsg } from '../api/axios';
import { useToast } from '../hooks/useToast';
import { useWorkspace } from '../hooks/useWorkspace';

import Button from '../components/ui/Button';
import Card, { CardHeader, CardBody } from '../components/ui/Card';
import { Skeleton } from '../components/ui/LoadingSpinner';
import EmptyState from '../components/ui/EmptyState';
import StatCard from '../components/dashboard/StatCard';
import SeverityBadge from '../components/findings/SeverityBadge';
import ScanStatusBadge from '../components/scans/ScanStatusBadge';

import { SEVERITY_META, SEVERITY_ORDER } from '../utils/severityColor';
import { humanize } from '../utils/statusColor';
import { riskLabel, riskColor } from '../utils/riskScore';
import { timeAgo, formatDate } from '../utils/formatDate';

// ---------------------------------------------------------------------------
// Inline helpers
// ---------------------------------------------------------------------------

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      {label != null && label !== '' ? (
        <p className="mb-1 font-medium text-slate-200">{label}</p>
      ) : null}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-slate-300">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ background: p.color || p.payload?.fill || '#22d3ee' }}
          />
          <span className="text-slate-400">{p.name}:</span>
          <span className="font-semibold text-slate-100">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

function SectionCard({ title, subtitle, icon, action, children, bodyClassName = '' }) {
  return (
    <Card className="flex flex-col">
      <CardHeader title={title} subtitle={subtitle} icon={icon} action={action} />
      <CardBody className={bodyClassName}>{children}</CardBody>
    </Card>
  );
}

function ChartEmpty({ icon: Icon = Activity, label = 'No data yet' }) {
  return (
    <div className="flex h-[240px] flex-col items-center justify-center gap-2 text-slate-500">
      <Icon className="h-7 w-7 opacity-60" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

function num(v) {
  return typeof v === 'number' && !Number.isNaN(v) ? v : 0;
}

// ---------------------------------------------------------------------------
// Skeleton view
// ---------------------------------------------------------------------------

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-36" />
      </div>

      <div className="stat-grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-8 w-16" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-xl lg:col-span-1" />
        <Skeleton className="h-64 rounded-xl lg:col-span-2" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function Dashboard() {
  const toast = useToast();
  const { workspace } = useWorkspace();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (mode = 'initial') => {
      if (mode === 'refresh') setRefreshing(true);
      try {
        const res = await workspaceApi.dashboard();
        setData(res);
        setError(null);
        if (mode === 'refresh') toast.success('Dashboard refreshed');
      } catch (e) {
        const msg = errMsg(e);
        setError(msg);
        if (mode === 'refresh') toast.error(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    load('initial');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = data?.stats || {};
  const severityCounts = data?.severityCounts || {};
  const categoryCounts = data?.categoryCounts || {};
  const scanTrend = data?.scanTrend || [];
  const recentFindings = data?.recentFindings || [];
  const recentScans = data?.recentScans || [];

  // --- chart data ---------------------------------------------------------
  const severityData = useMemo(
    () =>
      SEVERITY_ORDER.map((sev) => ({
        key: sev,
        name: SEVERITY_META[sev].label,
        value: num(severityCounts[sev]),
        fill: SEVERITY_META[sev].hex,
      })),
    [severityCounts]
  );
  const totalSeverity = severityData.reduce((a, b) => a + b.value, 0);

  const categoryData = useMemo(
    () =>
      Object.entries(categoryCounts)
        .map(([k, v]) => ({ key: k, name: humanize(k), value: num(v) }))
        .filter((d) => d.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, 8),
    [categoryCounts]
  );

  const trendData = useMemo(
    () =>
      scanTrend.map((s, i) => ({
        idx: i + 1,
        label: s.finishedAt ? formatDate(s.finishedAt, { time: false }) : `#${i + 1}`,
        riskScore: num(s.riskScore),
        project: s.project?.name || s.project || '—',
        id: s.id,
      })),
    [scanTrend]
  );

  const avgRisk = stats.averageRiskScore;
  const hasAvgRisk = typeof avgRisk === 'number' && !Number.isNaN(avgRisk);
  const riskHex = riskColor(hasAvgRisk ? avgRisk : null);

  // ------------------------------------------------------------------------
  if (loading) return <DashboardSkeleton />;

  if (error && !data) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <EmptyState
          icon={AlertTriangle}
          title="Couldn't load your dashboard"
          description={error}
          action={
            <Button variant="secondary" icon={RefreshCw} onClick={() => load('refresh')} loading={refreshing}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        workspaceName={workspace?.name}
        onRefresh={() => load('refresh')}
        refreshing={refreshing}
      />

      {/* Stat cards ---------------------------------------------------- */}
      <div className="stat-grid">
        <StatCard
          title="Total projects"
          value={num(stats.totalProjects)}
          icon={FolderGit2}
          tone="accent"
          helper="Repos under analysis"
        />
        <StatCard
          title="Completed scans"
          value={num(stats.completedScans)}
          icon={ScanLine}
          tone="blue"
          helper="Across all projects"
        />
        <StatCard
          title="Open findings"
          value={num(stats.openFindings)}
          icon={Bug}
          tone="yellow"
          helper="Awaiting triage or fix"
        />
        <StatCard
          title="Critical"
          value={num(stats.critical)}
          icon={ShieldAlert}
          tone="red"
          helper="Highest priority"
        />
        <StatCard
          title="High"
          value={num(stats.high)}
          icon={Flame}
          tone="orange"
          helper="Needs attention"
        />
        <StatCard
          title="Avg risk score"
          value={hasAvgRisk ? Math.round(avgRisk) : '—'}
          icon={Gauge}
          tone="accent"
          helper={hasAvgRisk ? riskLabel(avgRisk) : 'No scans yet'}
        />
      </div>

      {/* Risk score + severity chart ----------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Risk gauge card */}
        <Card className="flex flex-col lg:col-span-1">
          <CardHeader title="Posture" subtitle="Overall workspace risk" icon={Gauge} />
          <CardBody className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg viewBox="0 0 120 120" className="h-40 w-40 -rotate-90">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(30 41 59 / 0.6)" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke={riskHex}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 52}
                  strokeDashoffset={
                    2 * Math.PI * 52 * (1 - (hasAvgRisk ? Math.min(Math.max(avgRisk, 0), 100) : 0) / 100)
                  }
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-4xl font-bold" style={{ color: riskHex }}>
                  {hasAvgRisk ? Math.round(avgRisk) : '—'}
                </span>
                <span className="text-xs text-slate-500">/ 100</span>
              </div>
            </div>
            <div className="space-y-2">
              <span
                className="badge"
                style={{ background: `${riskHex}22`, color: riskHex, boxShadow: `inset 0 0 0 1px ${riskHex}55` }}
              >
                {riskLabel(hasAvgRisk ? avgRisk : null)} risk
              </span>
              {stats.weakestArea ? (
                <p className="text-sm text-slate-400">
                  Weakest area:{' '}
                  <span className="font-medium text-slate-200">{humanize(stats.weakestArea)}</span>
                </p>
              ) : (
                <p className="text-sm text-slate-500">No weakest area identified yet.</p>
              )}
            </div>
          </CardBody>
        </Card>

        {/* Findings by severity */}
        <Card className="flex flex-col lg:col-span-2">
          <CardHeader
            title="Findings by severity"
            subtitle={`${totalSeverity} total finding${totalSeverity === 1 ? '' : 's'}`}
            icon={ShieldAlert}
            action={
              <Button as={Link} to="/findings" variant="ghost" size="sm" icon={ArrowRight}>
                View all
              </Button>
            }
          />
          <CardBody>
            {totalSeverity === 0 ? (
              <ChartEmpty icon={ShieldAlert} label="No findings recorded yet" />
            ) : (
              <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={severityData.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {severityData
                        .filter((d) => d.value > 0)
                        .map((d) => (
                          <Cell key={d.key} fill={d.fill} />
                        ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <ul className="space-y-2">
                  {severityData.map((d) => (
                    <li key={d.key} className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2 text-slate-300">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                        {d.name}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-semibold text-slate-100">{d.value}</span>
                        <span className="w-12 text-right text-xs text-slate-500">
                          {totalSeverity ? Math.round((d.value / totalSeverity) * 100) : 0}%
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Category + trend ---------------------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Findings by category */}
        <SectionCard title="Findings by category" subtitle="Where risk concentrates" icon={Layers}>
          {categoryData.length === 0 ? (
            <ChartEmpty icon={Layers} label="No categorized findings yet" />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={categoryData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="rgb(51 65 85 / 0.35)" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fill: '#cbd5e1', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip cursor={{ fill: 'rgb(51 65 85 / 0.25)' }} content={<ChartTooltip />} />
                <Bar dataKey="value" name="Findings" radius={[0, 4, 4, 0]} fill="#22d3ee" barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionCard>

        {/* Scan trend */}
        <SectionCard title="Risk score trend" subtitle="Recent completed scans" icon={TrendingUp}>
          {trendData.length === 0 ? (
            <ChartEmpty icon={TrendingUp} label="Run a scan to see your risk trend" />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trendData} margin={{ left: -8, right: 12, top: 8 }}>
                <defs>
                  <linearGradient id="riskGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgb(51 65 85 / 0.35)" />
                <XAxis
                  dataKey="idx"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  cursor={{ stroke: 'rgb(51 65 85 / 0.6)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="rounded-lg border border-ink-700 bg-ink-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
                        <p className="font-medium text-slate-200">{p.project}</p>
                        <p className="text-slate-400">{p.label}</p>
                        <p className="mt-1 text-slate-300">
                          Risk: <span className="font-semibold text-slate-100">{p.riskScore}</span>
                        </p>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="riskScore"
                  name="Risk"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  fill="url(#riskGradient)"
                  dot={{ r: 3, fill: '#22d3ee', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </SectionCard>
      </div>

      {/* Recent activity ----------------------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent findings */}
        <SectionCard
          title="Recent findings"
          subtitle="Latest detected issues"
          icon={Bug}
          bodyClassName="p-0"
          action={
            <Button as={Link} to="/findings" variant="ghost" size="sm" icon={ArrowRight}>
              All findings
            </Button>
          }
        >
          {recentFindings.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Bug}
                title="No findings yet"
                description="Findings will appear here once you run your first scan."
                action={
                  <Button as={Link} to="/projects/import" variant="secondary" size="sm" icon={Plus}>
                    Import a project
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-ink-700/60">
              {recentFindings.map((f) => (
                <li key={f.id}>
                  <Link
                    to={`/findings/${f.id}`}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-ink-800/50"
                  >
                    <SeverityBadge severity={f.severity} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-200">{f.title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {f.project?.name || '—'}
                        {f.category ? <span className="text-slate-600"> · {humanize(f.category)}</span> : null}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-500">{timeAgo(f.createdAt)}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Recent scans */}
        <SectionCard
          title="Recent scans"
          subtitle="Latest analysis runs"
          icon={ScanLine}
          bodyClassName="p-0"
          action={
            <Button as={Link} to="/scans" variant="ghost" size="sm" icon={ArrowRight}>
              All scans
            </Button>
          }
        >
          {recentScans.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={ScanLine}
                title="No scans yet"
                description="Kick off a scan from a project to populate this list."
                action={
                  <Button as={Link} to="/projects" variant="secondary" size="sm" icon={ScanLine}>
                    Go to projects
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-ink-700/60">
              {recentScans.map((s) => {
                const hasRisk = typeof s.riskScore === 'number' && !Number.isNaN(s.riskScore);
                return (
                  <li key={s.id}>
                    <Link
                      to={`/scans/${s.id}`}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-ink-800/50"
                    >
                      <ScanStatusBadge status={s.status} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-200">
                          {s.project?.name || '—'}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {humanize(s.type)}
                          {s.scanNumber ? <span className="text-slate-600"> · #{s.scanNumber}</span> : null}
                          <span className="text-slate-600">
                            {' '}
                            · {timeAgo(s.finishedAt || s.startedAt || s.createdAt)}
                          </span>
                        </p>
                      </div>
                      {hasRisk ? (
                        <span
                          className="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold"
                          style={{
                            color: riskColor(s.riskScore),
                            background: `${riskColor(s.riskScore)}1a`,
                          }}
                        >
                          {Math.round(s.riskScore)}
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-slate-600">—</span>
                      )}
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-600" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page header (inline)
// ---------------------------------------------------------------------------

function PageHeader({ workspaceName, onRefresh, refreshing = false }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="section-title text-2xl font-bold text-slate-100">Security overview</h1>
        <p className="mt-1 text-sm text-slate-400">
          {workspaceName ? `${workspaceName} — ` : ''}
          AppSec posture across your projects, scans and findings.
        </p>
      </div>
      <div className="flex items-center gap-2">
        {onRefresh ? (
          <Button variant="secondary" icon={RefreshCw} onClick={onRefresh} loading={refreshing}>
            Refresh
          </Button>
        ) : null}
        <Button as={Link} to="/projects/import" variant="primary" icon={Plus}>
          Import project
        </Button>
      </div>
    </div>
  );
}
