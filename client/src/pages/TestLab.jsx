import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  FlaskConical,
  ArrowLeft,
  Sparkles,
  Copy,
  Check,
  Download,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  RotateCcw,
  FileCode2,
  Beaker,
  Link2,
} from 'lucide-react'

import { useToast } from '../hooks/useToast'
import { projectsApi } from '../api/projectsApi'
import { testsApi } from '../api/testsApi'
import { errMsg } from '../api/axios'

import Button from '../components/ui/Button'
import Card, { CardBody } from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Select from '../components/ui/Select'
import EmptyState from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/LoadingSpinner'
import MonacoCodeViewer from '../components/ui/MonacoCodeViewer'
import SeverityBadge from '../components/findings/SeverityBadge'

import { TEST_STATUS, humanize } from '../utils/statusColor'
import { timeAgo } from '../utils/formatDate'

const GENERATE_TYPES = [
  { value: 'ALL', label: 'All test types' },
  { value: 'AUTHORIZATION', label: 'Authorization' },
  { value: 'VALIDATION', label: 'Input validation' },
  { value: 'SENSITIVE_RESPONSE', label: 'Sensitive response' },
]

// Derive a safe download filename from the test's file path / name.
function downloadName(test) {
  const raw =
    (test.filePath && test.filePath.split(/[\\/]/).pop()) ||
    test.testName ||
    'generated-test'
  let base = raw.replace(/\.(test|spec)\.(js|jsx|ts|tsx)$/i, '')
  base = base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!base) base = 'generated-test'
  return `${base}.test.js`
}

function TestStatusBadge({ status }) {
  const cls = TEST_STATUS[status] || 'badge badge-neutral'
  return <span className={cls}>{humanize(status)}</span>
}

function TestCard({ test, onApplied }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [applying, setApplying] = useState(false)

  const content = test.content || ''
  const isApplied = test.status === 'APPLIED'

  const copy = useCallback(async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(content)
      } else {
        const ta = document.createElement('textarea')
        ta.value = content
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopied(true)
      toast.success('Test copied to clipboard')
      setTimeout(() => setCopied(false), 1600)
    } catch (e) {
      toast.error(errMsg(e))
    }
  }, [content, toast])

  const download = useCallback(() => {
    try {
      const blob = new Blob([content], { type: 'text/javascript;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = downloadName(test)
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('Downloaded test file')
    } catch (e) {
      toast.error(errMsg(e))
    }
  }, [content, test, toast])

  const markApplied = useCallback(async () => {
    if (applying || isApplied) return
    setApplying(true)
    try {
      await testsApi.updateStatus(test.id, { status: 'APPLIED' })
      toast.success('Marked as applied')
      await onApplied()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setApplying(false)
    }
  }, [applying, isApplied, test.id, toast, onApplied])

  const finding = test.finding

  return (
    <Card className="card-hover overflow-hidden">
      <CardBody className="space-y-4">
        {/* Title row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Beaker className="h-4 w-4 shrink-0 text-accent-400" />
              <h3
                className="truncate font-medium text-slate-100"
                title={test.testName}
              >
                {test.testName || 'Untitled test'}
              </h3>
            </div>
            {test.filePath ? (
              <div className="mt-1 flex items-center gap-1.5">
                <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span
                  className="truncate font-mono text-xs text-slate-400"
                  title={test.filePath}
                >
                  {test.filePath}
                </span>
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {test.framework ? (
              <Badge tone="blue">{test.framework}</Badge>
            ) : null}
            <TestStatusBadge status={test.status} />
          </div>
        </div>

        {/* Meta: related finding + created */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
          {finding ? (
            <span className="inline-flex items-center gap-1.5">
              <Link2 className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-slate-500">Finding:</span>
              <Link
                to={`/findings/${finding.id}`}
                className="link inline-flex max-w-[16rem] items-center gap-1.5 truncate"
                title={finding.title}
              >
                <span className="truncate">{finding.title}</span>
              </Link>
              {finding.severity ? (
                <SeverityBadge severity={finding.severity} />
              ) : null}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Link2 className="h-3.5 w-3.5" />
              Not linked to a finding
            </span>
          )}
          {test.createdAt ? (
            <span title={test.createdAt}>Generated {timeAgo(test.createdAt)}</span>
          ) : null}
        </div>

        {/* Code preview toggle */}
        <div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 transition hover:text-slate-100"
            aria-expanded={open}
          >
            {open ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            {open ? 'Hide test code' : 'Show test code'}
          </button>
          {open ? (
            <div className="mt-3">
              {content ? (
                <MonacoCodeViewer
                  value={content}
                  language="javascript"
                  filename={test.filePath || test.testName}
                  height={320}
                />
              ) : (
                <div className="rounded-lg border border-ink-700 bg-ink-900/60 px-3 py-6 text-center text-sm text-slate-500">
                  This test has no code content.
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 border-t border-ink-700/70 pt-4">
          <Button
            variant="secondary"
            size="sm"
            icon={copied ? Check : Copy}
            onClick={copy}
            disabled={!content}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={Download}
            onClick={download}
            disabled={!content}
          >
            Download
          </Button>
          <Button
            variant={isApplied ? 'ghost' : 'primary'}
            size="sm"
            icon={CheckCircle2}
            loading={applying}
            disabled={applying || isApplied}
            onClick={markApplied}
          >
            {isApplied ? 'Applied' : 'Mark applied'}
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}

export default function TestLab() {
  const { id } = useParams()
  const toast = useToast()

  const [project, setProject] = useState(null)
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [genType, setGenType] = useState('ALL')
  const [generating, setGenerating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [projectRes, testsRes] = await Promise.all([
        projectsApi.get(id),
        testsApi.listForProject(id),
      ])
      setProject(projectRes.project || null)
      setTests(testsRes.tests || [])
    } catch (e) {
      setError(errMsg(e))
      setProject(null)
      setTests([])
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  // Lightweight reload of just the tests list (used after status updates).
  const reloadTests = useCallback(async () => {
    try {
      const testsRes = await testsApi.listForProject(id)
      setTests(testsRes.tests || [])
    } catch (e) {
      toast.error(errMsg(e))
    }
  }, [id, toast])

  const generate = useCallback(async () => {
    if (generating) return
    setGenerating(true)
    try {
      const res = await testsApi.generate(id, { type: genType })
      const created = res.tests?.length ?? 0
      await reloadTests()
      if (created > 0) {
        toast.success(
          `Generated ${created} test${created === 1 ? '' : 's'}`
        )
      } else {
        toast.success('No new tests to generate')
      }
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setGenerating(false)
    }
  }, [generating, id, genType, reloadTests, toast])

  const stats = useMemo(() => {
    const total = tests.length
    const applied = tests.filter((t) => t.status === 'APPLIED').length
    const linked = tests.filter((t) => t.finding).length
    return { total, applied, linked }
  }, [tests])

  // ---- Loading skeleton ----
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card space-y-4 p-5">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ---- Error state ----
  if (error) {
    return (
      <div className="space-y-6">
        <Link
          to={`/projects/${id}`}
          className="link inline-flex items-center gap-1.5 text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to project
        </Link>
        <div className="card p-0">
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load the Test Lab"
            description={error}
            action={
              <Button variant="secondary" icon={RotateCcw} onClick={load}>
                Retry
              </Button>
            }
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to={`/projects/${id}`}
        className="link inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {project?.name || 'project'}
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="section-title flex items-center gap-2">
            <FlaskConical className="h-6 w-6 shrink-0 text-accent-400" />
            <span className="truncate">
              Test Lab
              {project?.name ? (
                <span className="text-slate-400"> — {project.name}</span>
              ) : null}
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Generate and manage security regression tests derived from this
            project's findings.
          </p>
        </div>

        {/* Generate control */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="w-full sm:w-56">
            <Select
              label="Test type"
              options={GENERATE_TYPES}
              value={genType}
              onChange={(e) => setGenType(e.target.value)}
              disabled={generating}
            />
          </div>
          <Button
            variant="primary"
            icon={Sparkles}
            loading={generating}
            disabled={generating}
            onClick={generate}
          >
            Generate tests
          </Button>
        </div>
      </div>

      {/* Summary stats */}
      {tests.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <span className="badge badge-neutral">{stats.total} total</span>
          <span className="badge badge-accent">{stats.applied} applied</span>
          <span className="badge badge-neutral">{stats.linked} linked to findings</span>
        </div>
      ) : null}

      {/* Tests list / empty */}
      {tests.length === 0 ? (
        <div className="card p-0">
          <EmptyState
            icon={Beaker}
            title="No generated tests yet"
            description="Generate authorization, validation and sensitive-response tests from this project's findings to verify fixes and prevent regressions."
            action={
              <Button
                variant="primary"
                icon={Sparkles}
                loading={generating}
                disabled={generating}
                onClick={generate}
              >
                Generate tests
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {tests.map((test) => (
            <TestCard key={test.id} test={test} onApplied={reloadTests} />
          ))}
        </div>
      )}
    </div>
  )
}
