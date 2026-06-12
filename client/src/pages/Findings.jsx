import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Search,
  ShieldAlert,
  Filter,
  X,
  CheckCircle2,
  AlertTriangle,
  ShieldX,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Route as RouteIcon,
  RotateCcw,
} from 'lucide-react'

import { useToast } from '../hooks/useToast'
import { useDebounce } from '../hooks/useDebounce'
import { findingsApi } from '../api/findingsApi'
import { errMsg } from '../api/axios'

import Button from '../components/ui/Button'
import Select from '../components/ui/Select'
import Input from '../components/ui/Input'
import Badge from '../components/ui/Badge'
import DataTable from '../components/ui/DataTable'
import EmptyState from '../components/ui/EmptyState'
import SeverityBadge from '../components/findings/SeverityBadge'
import FindingStatusBadge from '../components/findings/FindingStatusBadge'

import { timeAgo } from '../utils/formatDate'
import { confidenceMeta } from '../utils/severityColor'
import { humanize } from '../utils/statusColor'

const CATEGORY_VALUES = [
  'AUTHENTICATION',
  'SESSION_MANAGEMENT',
  'ACCESS_CONTROL',
  'INPUT_VALIDATION',
  'API_SECURITY',
  'SECRETS',
  'DEPENDENCIES',
  'CONFIGURATION',
  'ERROR_HANDLING',
  'BUSINESS_LOGIC',
  'DATA_EXPOSURE',
  'INFRASTRUCTURE',
]

const SEVERITY_VALUES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']
const STATUS_VALUES = [
  'OPEN',
  'TRIAGED',
  'FIX_IN_PROGRESS',
  'FIXED',
  'ACCEPTED_RISK',
  'FALSE_POSITIVE',
]
const CONFIDENCE_VALUES = ['LOW', 'MEDIUM', 'HIGH']

const PAGE_SIZE = 20

const toOptions = (values) => values.map((v) => ({ value: v, label: humanize(v) }))

function ConfidenceCell({ confidence }) {
  if (!confidence) return <span className="text-slate-500">—</span>
  const meta = confidenceMeta(confidence)
  const hex = meta?.hex
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="h-2 w-2 rounded-full"
        style={hex ? { backgroundColor: hex } : undefined}
      />
      <span className="text-sm text-slate-300">
        {meta?.label || humanize(confidence)}
      </span>
    </span>
  )
}

function AffectedCell({ finding }) {
  if (finding.affectedRoute) {
    const { method, path } = finding.affectedRoute
    return (
      <span className="inline-flex max-w-[18rem] items-center gap-1.5">
        <RouteIcon className="h-3.5 w-3.5 shrink-0 text-accent-400" />
        <span className="badge badge-accent shrink-0 font-mono text-[10px] uppercase">
          {method}
        </span>
        <span className="truncate font-mono text-xs text-slate-300" title={path}>
          {path}
        </span>
      </span>
    )
  }
  if (finding.affectedFilePath) {
    return (
      <span className="inline-flex max-w-[18rem] items-center gap-1.5">
        <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        <span
          className="truncate font-mono text-xs text-slate-300"
          title={finding.affectedFilePath}
        >
          {finding.affectedFilePath}
        </span>
      </span>
    )
  }
  return <span className="text-slate-500">—</span>
}

export default function Findings() {
  const navigate = useNavigate()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const projectId = searchParams.get('projectId') || ''

  const [searchInput, setSearchInput] = useState('')
  const debouncedSearch = useDebounce(searchInput, 350)

  const [severity, setSeverity] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [confidence, setConfidence] = useState('')
  const [page, setPage] = useState(1)

  const [findings, setFindings] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selected, setSelected] = useState(() => new Set())
  const [bulkBusy, setBulkBusy] = useState(false)

  // Reset to first page whenever filters change.
  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, severity, category, status, confidence, projectId])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = { page, pageSize: PAGE_SIZE }
      if (projectId) params.projectId = projectId
      if (severity) params.severity = severity
      if (category) params.category = category
      if (status) params.status = status
      if (confidence) params.confidence = confidence
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim()

      const data = await findingsApi.list(params)
      setFindings(data.findings || [])
      setMeta(data.meta || null)
    } catch (e) {
      setError(errMsg(e))
      setFindings([])
      setMeta(null)
    } finally {
      setLoading(false)
    }
  }, [page, projectId, severity, category, status, confidence, debouncedSearch])

  useEffect(() => {
    load()
  }, [load])

  // Drop selections that are no longer on the visible page.
  useEffect(() => {
    setSelected((prev) => {
      if (prev.size === 0) return prev
      const visible = new Set(findings.map((f) => f.id))
      const next = new Set()
      for (const id of prev) if (visible.has(id)) next.add(id)
      return next.size === prev.size ? prev : next
    })
  }, [findings])

  const activeFilterCount = useMemo(
    () =>
      [severity, category, status, confidence, debouncedSearch.trim()].filter(Boolean)
        .length,
    [severity, category, status, confidence, debouncedSearch]
  )

  const allVisibleSelected =
    findings.length > 0 && findings.every((f) => selected.has(f.id))
  const someVisibleSelected = findings.some((f) => selected.has(f.id))

  const toggleAll = useCallback(() => {
    setSelected((prev) => {
      const next = new Set(prev)
      const everySelected = findings.length > 0 && findings.every((f) => next.has(f.id))
      if (everySelected) {
        findings.forEach((f) => next.delete(f.id))
      } else {
        findings.forEach((f) => next.add(f.id))
      }
      return next
    })
  }, [findings])

  const toggleOne = useCallback((id) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const clearFilters = () => {
    setSearchInput('')
    setSeverity('')
    setCategory('')
    setStatus('')
    setConfidence('')
  }

  const clearProjectFilter = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('projectId')
    setSearchParams(next, { replace: true })
  }

  const bulkUpdate = async (newStatus, verb) => {
    const ids = Array.from(selected)
    if (ids.length === 0 || bulkBusy) return
    setBulkBusy(true)
    let ok = 0
    let failed = 0
    for (const id of ids) {
      try {
        await findingsApi.updateStatus(id, { status: newStatus })
        ok += 1
      } catch (e) {
        failed += 1
        if (failed === 1) toast.error(errMsg(e))
      }
    }
    setBulkBusy(false)
    if (ok > 0) {
      toast.success(
        `${ok} finding${ok === 1 ? '' : 's'} marked ${verb}${
          failed ? ` (${failed} failed)` : ''
        }`
      )
    } else if (failed > 0) {
      toast.error(`Failed to update ${failed} finding${failed === 1 ? '' : 's'}`)
    }
    setSelected(new Set())
    await load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'select',
        header: (
          <input
            type="checkbox"
            aria-label="Select all on page"
            className="h-4 w-4 cursor-pointer rounded border-ink-600 bg-ink-800 text-accent-500 focus:ring-accent-500"
            checked={allVisibleSelected}
            ref={(el) => {
              if (el) el.indeterminate = !allVisibleSelected && someVisibleSelected
            }}
            onChange={toggleAll}
            onClick={(e) => e.stopPropagation()}
          />
        ),
        className: 'w-10',
        render: (f) => (
          <input
            type="checkbox"
            aria-label={`Select ${f.title}`}
            className="h-4 w-4 cursor-pointer rounded border-ink-600 bg-ink-800 text-accent-500 focus:ring-accent-500"
            checked={selected.has(f.id)}
            onChange={() => toggleOne(f.id)}
            onClick={(e) => e.stopPropagation()}
          />
        ),
      },
      {
        key: 'title',
        header: 'Finding',
        className: 'min-w-[16rem]',
        render: (f) => (
          <div className="min-w-0">
            <div className="truncate font-medium text-slate-100" title={f.title}>
              {f.title}
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="badge badge-neutral text-[10px] uppercase tracking-wide">
                {humanize(f.category)}
              </span>
              {f.cwe ? (
                <span className="font-mono text-[10px] text-slate-500">
                  CWE-{String(f.cwe).replace(/^CWE-?/i, '')}
                </span>
              ) : null}
            </div>
          </div>
        ),
      },
      {
        key: 'severity',
        header: 'Severity',
        className: 'w-28',
        render: (f) => <SeverityBadge severity={f.severity} />,
      },
      {
        key: 'confidence',
        header: 'Confidence',
        className: 'w-28',
        render: (f) => <ConfidenceCell confidence={f.confidence} />,
      },
      {
        key: 'status',
        header: 'Status',
        className: 'w-36',
        render: (f) => <FindingStatusBadge status={f.status} />,
      },
      {
        key: 'project',
        header: 'Project',
        className: 'w-40',
        render: (f) =>
          f.project ? (
            <Link
              to={`/projects/${f.project.id}`}
              className="link truncate text-sm"
              onClick={(e) => e.stopPropagation()}
              title={f.project.name}
            >
              {f.project.name}
            </Link>
          ) : (
            <span className="text-slate-500">—</span>
          ),
      },
      {
        key: 'affected',
        header: 'Affected',
        className: 'min-w-[14rem]',
        render: (f) => <AffectedCell finding={f} />,
      },
      {
        key: 'createdAt',
        header: 'Found',
        className: 'w-28 whitespace-nowrap',
        render: (f) => (
          <span className="text-sm text-slate-400" title={f.createdAt}>
            {timeAgo(f.createdAt)}
          </span>
        ),
      },
    ],
    [allVisibleSelected, someVisibleSelected, selected, toggleAll, toggleOne]
  )

  const total = meta?.total ?? findings.length
  const totalPages = meta?.totalPages ?? 1
  const currentPage = meta?.page ?? page
  const hasPrev = currentPage > 1
  const hasNext = currentPage < totalPages
  const rangeStart = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, total)

  const selectedCount = selected.size

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="section-title flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-accent-400" />
            Findings
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Security findings across {projectId ? 'this project' : 'all projects'} —
            triage, filter and act in bulk.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {projectId ? (
            <Badge tone="accent">
              <span className="inline-flex items-center gap-1">
                Filtered by project
                <button
                  type="button"
                  onClick={clearProjectFilter}
                  className="ml-0.5 rounded hover:text-white"
                  aria-label="Clear project filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            </Badge>
          ) : null}
          {!loading && !error ? (
            <span className="text-sm text-slate-400">
              {total.toLocaleString()} total
            </span>
          ) : null}
        </div>
      </div>

      {/* Filters */}
      <div className="panel space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2 lg:col-span-2">
            <Input
              label="Search"
              placeholder="Search title, file, CWE…"
              icon={Search}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <Select
            label="Severity"
            placeholder="All severities"
            options={toOptions(SEVERITY_VALUES)}
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          />
          <Select
            label="Category"
            placeholder="All categories"
            options={toOptions(CATEGORY_VALUES)}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <Select
            label="Status"
            placeholder="All statuses"
            options={toOptions(STATUS_VALUES)}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          />
          <Select
            label="Confidence"
            placeholder="All confidence"
            options={toOptions(CONFIDENCE_VALUES)}
            value={confidence}
            onChange={(e) => setConfidence(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            {activeFilterCount > 0
              ? `${activeFilterCount} active filter${activeFilterCount === 1 ? '' : 's'}`
              : 'No filters applied'}
          </div>
          {activeFilterCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={clearFilters}
            >
              Reset filters
            </Button>
          ) : null}
        </div>
      </div>

      {/* Bulk actions bar */}
      {selectedCount > 0 ? (
        <div className="card flex flex-col gap-3 border-accent-500/40 bg-accent-500/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm">
            <span className="badge badge-accent">{selectedCount} selected</span>
            <button
              type="button"
              className="link text-xs"
              onClick={() => setSelected(new Set())}
            >
              Clear selection
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={CheckCircle2}
              loading={bulkBusy}
              disabled={bulkBusy}
              onClick={() => bulkUpdate('TRIAGED', 'triaged')}
            >
              Mark triaged
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={ShieldX}
              loading={bulkBusy}
              disabled={bulkBusy}
              onClick={() => bulkUpdate('FALSE_POSITIVE', 'false positive')}
            >
              Mark false positive
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={AlertTriangle}
              loading={bulkBusy}
              disabled={bulkBusy}
              onClick={() => bulkUpdate('ACCEPTED_RISK', 'accepted risk')}
            >
              Mark accepted risk
            </Button>
          </div>
        </div>
      ) : null}

      {/* Error state */}
      {error && !loading ? (
        <div className="card p-0">
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load findings"
            description={error}
            action={
              <Button variant="secondary" icon={RotateCcw} onClick={load}>
                Retry
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {/* Table */}
          <div className="card p-0">
            <DataTable
              columns={columns}
              rows={findings}
              rowKey="id"
              loading={loading}
              onRowClick={(f) => navigate(`/findings/${f.id}`)}
              empty={
                <EmptyState
                  icon={ShieldAlert}
                  title={
                    activeFilterCount > 0 || projectId
                      ? 'No findings match your filters'
                      : 'No findings yet'
                  }
                  description={
                    activeFilterCount > 0 || projectId
                      ? 'Try broadening or resetting your filters to see more results.'
                      : 'Run a scan on a project to surface security findings here.'
                  }
                  action={
                    activeFilterCount > 0 ? (
                      <Button
                        variant="secondary"
                        icon={RotateCcw}
                        onClick={clearFilters}
                      >
                        Reset filters
                      </Button>
                    ) : (
                      <Button as={Link} to="/projects" variant="secondary">
                        Go to projects
                      </Button>
                    )
                  }
                />
              }
            />
          </div>

          {/* Pagination */}
          {!loading && findings.length > 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <p className="text-sm text-slate-400">
                Showing{' '}
                <span className="font-medium text-slate-200">{rangeStart}</span>–
                <span className="font-medium text-slate-200">{rangeEnd}</span> of{' '}
                <span className="font-medium text-slate-200">
                  {total.toLocaleString()}
                </span>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={!hasPrev || loading}
                  onClick={() => hasPrev && setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span className="px-1 text-sm text-slate-400">
                  Page {currentPage} of {Math.max(totalPages, 1)}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!hasNext || loading}
                  onClick={() => hasNext && setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
