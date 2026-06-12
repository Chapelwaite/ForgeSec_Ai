import { useState, useEffect, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Wrench,
  FileCode2,
  Copy,
  Download,
  Check,
  X,
  ShieldAlert,
  RefreshCw,
  Info,
  ClipboardCheck,
} from 'lucide-react'

import { projectsApi } from '../api/projectsApi'
import { patchesApi } from '../api/patchesApi'
import { errMsg } from '../api/axios'

import { useToast } from '../hooks/useToast'

import Button from '../components/ui/Button'
import Card, { CardHeader, CardBody } from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Select from '../components/ui/Select'
import DiffViewer from '../components/ui/DiffViewer'
import EmptyState from '../components/ui/EmptyState'
import LoadingSpinner, { Skeleton } from '../components/ui/LoadingSpinner'
import SeverityBadge from '../components/findings/SeverityBadge'

import { PATCH_STATUS, humanize } from '../utils/statusColor'
import { timeAgo } from '../utils/formatDate'

// ---- helpers -------------------------------------------------------------

const STATUS_TONE = {
  SUGGESTED: 'blue',
  APPLIED: 'green',
  REJECTED: 'red',
  NEEDS_REVIEW: 'yellow',
}

function statusTone(status) {
  return STATUS_TONE[status] || 'neutral'
}

function PatchStatusBadge({ status }) {
  return <Badge tone={statusTone(status)}>{humanize(status)}</Badge>
}

async function copyToClipboard(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  // Fallback for non-secure contexts
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  try {
    document.execCommand('copy')
  } finally {
    document.body.removeChild(ta)
  }
}

function downloadDiff(patch) {
  const content =
    patch.unifiedDiff ||
    buildPseudoDiff(patch) ||
    patch.afterSnippet ||
    ''
  const safeName = (patch.filePath || patch.title || 'patch')
    .replace(/[^a-z0-9.\-_]+/gi, '_')
    .replace(/^_+|_+$/g, '')
  const fileName = `${safeName || 'patch'}.diff`
  const blob = new Blob([content], { type: 'text/x-patch;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // Defer revoke so the download has a chance to start
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function buildPseudoDiff(patch) {
  if (!patch.beforeSnippet && !patch.afterSnippet) return ''
  const header = patch.filePath
    ? `--- a/${patch.filePath}\n+++ b/${patch.filePath}\n`
    : ''
  const before = (patch.beforeSnippet || '')
    .split('\n')
    .map((l) => `-${l}`)
    .join('\n')
  const after = (patch.afterSnippet || '')
    .split('\n')
    .map((l) => `+${l}`)
    .join('\n')
  return `${header}${before}${before && after ? '\n' : ''}${after}`
}

// ---- patch card ----------------------------------------------------------

function PatchCard({ patch, projectId, onStatusChange }) {
  const toast = useToast()
  const [busy, setBusy] = useState(null) // 'APPLIED' | 'REJECTED' | null
  const [copied, setCopied] = useState(null) // 'diff' | 'after' | null

  const finding = patch.finding
  const isApplied = patch.status === 'APPLIED'
  const isRejected = patch.status === 'REJECTED'

  const handleCopy = useCallback(
    async (kind) => {
      try {
        const text =
          kind === 'diff'
            ? patch.unifiedDiff || buildPseudoDiff(patch)
            : patch.afterSnippet || ''
        if (!text) {
          toast.error(
            kind === 'diff'
              ? 'No diff content available to copy.'
              : 'No patched code available to copy.'
          )
          return
        }
        await copyToClipboard(text)
        setCopied(kind)
        toast.success(
          kind === 'diff' ? 'Diff copied to clipboard.' : 'Patched code copied to clipboard.'
        )
        setTimeout(() => setCopied((c) => (c === kind ? null : c)), 1800)
      } catch (e) {
        toast.error(errMsg(e))
      }
    },
    [patch, toast]
  )

  const handleDownload = useCallback(() => {
    try {
      downloadDiff(patch)
      toast.success('Diff downloaded.')
    } catch (e) {
      toast.error(errMsg(e))
    }
  }, [patch, toast])

  const setStatus = useCallback(
    async (status) => {
      setBusy(status)
      try {
        await patchesApi.updateStatus(patch.id, { status })
        toast.success(
          status === 'APPLIED'
            ? 'Patch marked as applied.'
            : 'Patch marked as rejected.'
        )
        onStatusChange?.(patch.id, status)
      } catch (e) {
        toast.error(errMsg(e))
      } finally {
        setBusy(null)
      }
    },
    [patch.id, toast, onStatusChange]
  )

  const hasDiff = !!(patch.unifiedDiff || patch.beforeSnippet || patch.afterSnippet)

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Wrench className="h-4 w-4 shrink-0 text-accent-400" />
              <h3 className="truncate text-base font-semibold text-slate-100">
                {patch.title || 'Untitled patch'}
              </h3>
              <PatchStatusBadge status={patch.status} />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              {patch.filePath && (
                <span className="inline-flex max-w-full items-center gap-1.5 font-mono">
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{patch.filePath}</span>
                </span>
              )}
              {patch.createdAt && (
                <span className="inline-flex items-center gap-1">
                  Suggested {timeAgo(patch.createdAt)}
                </span>
              )}
            </div>

            {finding && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase tracking-wide text-slate-500">
                  Related finding
                </span>
                {finding.severity && <SeverityBadge severity={finding.severity} />}
                <Link
                  to={`/projects/${projectId}/findings/${finding.id}`}
                  className="link truncate text-sm"
                  title={finding.title}
                >
                  {finding.title}
                </Link>
                {finding.category && (
                  <Badge tone="neutral">{humanize(finding.category)}</Badge>
                )}
              </div>
            )}
          </div>

          {/* Quick actions */}
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={copied === 'diff' ? ClipboardCheck : Copy}
              onClick={() => handleCopy('diff')}
              disabled={!hasDiff}
            >
              {copied === 'diff' ? 'Copied' : 'Copy diff'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={copied === 'after' ? ClipboardCheck : Copy}
              onClick={() => handleCopy('after')}
              disabled={!patch.afterSnippet}
            >
              {copied === 'after' ? 'Copied' : 'Copy patched'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Download}
              onClick={handleDownload}
              disabled={!hasDiff}
            >
              .diff
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardBody className="space-y-4">
        {patch.description && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
            {patch.description}
          </p>
        )}

        {hasDiff ? (
          <div className="overflow-hidden rounded-lg border border-ink-800">
            <DiffViewer
              unifiedDiff={patch.unifiedDiff}
              before={patch.beforeSnippet}
              after={patch.afterSnippet}
              language="javascript"
              height={360}
            />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-ink-700 bg-ink-900/40 p-4 text-sm text-slate-400">
            No diff content was generated for this patch.
          </div>
        )}

        {/* Decision actions */}
        <div className="flex flex-col gap-3 border-t border-ink-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            Suggestion only — review carefully and apply manually. ForgeSec never
            writes changes to your code.
          </p>
          <div className="flex shrink-0 gap-2">
            <Button
              variant="danger"
              size="sm"
              icon={X}
              onClick={() => setStatus('REJECTED')}
              loading={busy === 'REJECTED'}
              disabled={isRejected || !!busy}
            >
              {isRejected ? 'Rejected' : 'Reject'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Check}
              onClick={() => setStatus('APPLIED')}
              loading={busy === 'APPLIED'}
              disabled={isApplied || !!busy}
            >
              {isApplied ? 'Applied' : 'Mark applied'}
            </Button>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}

// ---- page ----------------------------------------------------------------

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All statuses' },
  ...Object.keys(PATCH_STATUS || {
    SUGGESTED: 1,
    APPLIED: 1,
    REJECTED: 1,
    NEEDS_REVIEW: 1,
  }).map((s) => ({ value: s, label: humanize(s) })),
]

export default function PatchCenter() {
  const { id } = useParams()
  const toast = useToast()

  const [project, setProject] = useState(null)
  const [patches, setPatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [statusFilter, setStatusFilter] = useState('ALL')

  const load = useCallback(
    async ({ silent } = {}) => {
      if (silent) setRefreshing(true)
      else setLoading(true)
      setError(null)
      try {
        const [proj, patchRes] = await Promise.all([
          projectsApi.get(id),
          patchesApi.listForProject(id),
        ])
        setProject(proj.project)
        setPatches(Array.isArray(patchRes.patches) ? patchRes.patches : [])
      } catch (e) {
        setError(errMsg(e))
        if (silent) toast.error(errMsg(e))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [id, toast]
  )

  useEffect(() => {
    load()
  }, [load])

  const handleStatusChange = useCallback((patchId, status) => {
    setPatches((prev) =>
      prev.map((p) => (p.id === patchId ? { ...p, status } : p))
    )
  }, [])

  const filtered =
    statusFilter === 'ALL'
      ? patches
      : patches.filter((p) => p.status === statusFilter)

  const counts = patches.reduce((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1
    return acc
  }, {})

  // ---- header --------------------------------------------------------------

  const header = (
    <div className="space-y-4">
      <Link
        to={`/projects/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-accent-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to project
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-accent-400">
            <Wrench className="h-5 w-5" />
            <span className="section-title">Patch Center</span>
          </div>
          <h1 className="mt-1 truncate text-2xl font-bold text-slate-100">
            {project?.name ? (
              <>
                Patch Center{' '}
                <span className="text-slate-500">—</span>{' '}
                <span className="text-accent-400">{project.name}</span>
              </>
            ) : (
              'Patch Center'
            )}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            AI-suggested fixes for findings. Review and apply manually — nothing is
            changed automatically.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {patches.length > 0 && (
            <div className="w-44">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={STATUS_FILTER_OPTIONS}
              />
            </div>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => load({ silent: true })}
            loading={refreshing}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>
      </div>

      {patches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">
            {patches.length} patch{patches.length === 1 ? '' : 'es'} total
          </span>
          {Object.entries(counts).map(([status, n]) => (
            <Badge key={status} tone={statusTone(status)}>
              {humanize(status)}: {n}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )

  // ---- states --------------------------------------------------------------

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-96" />
        </div>
        {[0, 1].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-1/2" />
            </CardHeader>
            <CardBody className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-48 w-full" />
            </CardBody>
          </Card>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <Card>
          <CardBody>
            <EmptyState
              icon={ShieldAlert}
              title="Could not load patches"
              description={error}
              action={
                <Button
                  variant="primary"
                  icon={RefreshCw}
                  onClick={() => load()}
                >
                  Try again
                </Button>
              }
            />
          </CardBody>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {header}

      {patches.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={Wrench}
              title="No patch suggestions yet"
              description="Run a scan and generate patches from individual findings to see suggested fixes here."
              action={
                <Button as={Link} to={`/projects/${id}/findings`} variant="primary">
                  View findings
                </Button>
              }
            />
          </CardBody>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={Wrench}
              title="No matching patches"
              description={`No patches with status "${humanize(statusFilter)}".`}
              action={
                <Button variant="secondary" onClick={() => setStatusFilter('ALL')}>
                  Clear filter
                </Button>
              }
            />
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-5">
          {refreshing && (
            <div className="flex items-center justify-center py-1">
              <LoadingSpinner label="Refreshing…" />
            </div>
          )}
          {filtered.map((patch) => (
            <PatchCard
              key={patch.id}
              patch={patch}
              projectId={id}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      )}
    </div>
  )
}
