import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileCode2,
  FlaskConical,
  History,
  Layers,
  Lightbulb,
  Link2,
  Route as RouteIcon,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Target,
  Wrench,
} from 'lucide-react'
import { findingsApi } from '../api/findingsApi'
import { errMsg } from '../api/axios'
import { useToast } from '../hooks/useToast'
import Button from '../components/ui/Button'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Select from '../components/ui/Select'
import CodeBlock from '../components/ui/CodeBlock'
import MonacoCodeViewer from '../components/ui/MonacoCodeViewer'
import DiffViewer from '../components/ui/DiffViewer'
import EmptyState from '../components/ui/EmptyState'
import LoadingSpinner, { Skeleton } from '../components/ui/LoadingSpinner'
import SeverityBadge from '../components/findings/SeverityBadge'
import FindingStatusBadge from '../components/findings/FindingStatusBadge'
import { FINDING_STATUS, humanize } from '../utils/statusColor'
import { confidenceMeta } from '../utils/severityColor'
import { jsonPretty } from '../utils/jsonPretty'
import { formatDate, timeAgo } from '../utils/formatDate'

const STATUS_OPTIONS = Object.keys(FINDING_STATUS).map((value) => ({
  value,
  label: humanize(value),
}))

// Detect a language hint for the Monaco viewer from a file path / framework.
function detectLanguage(path = '', framework = '') {
  const p = String(path || '').toLowerCase()
  const f = String(framework || '').toLowerCase()
  if (p.endsWith('.ts') || p.endsWith('.tsx') || f.includes('typescript')) return 'typescript'
  if (p.endsWith('.py') || f.includes('pytest') || f.includes('python')) return 'python'
  if (p.endsWith('.go')) return 'go'
  if (p.endsWith('.rb')) return 'ruby'
  if (p.endsWith('.java')) return 'java'
  if (p.endsWith('.php')) return 'php'
  if (p.endsWith('.json')) return 'json'
  return 'javascript'
}

function hasEvidence(evidence) {
  if (evidence == null) return false
  if (typeof evidence === 'object') return Object.keys(evidence).length > 0
  return String(evidence).trim().length > 0
}

// Small labelled section used inside cards.
function Section({ icon: Icon, title, action, children, className = '' }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-300">
          {Icon ? <Icon className="h-4 w-4 text-accent-400" /> : null}
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function MetaRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <span className="shrink-0 text-xs uppercase tracking-wide text-slate-500">{label}</span>
      <span className="min-w-0 text-right text-sm text-slate-200">{children}</span>
    </div>
  )
}

function LoadingState() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Skeleton className="mb-4 h-4 w-32" />
      <Skeleton className="mb-6 h-9 w-2/3" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  )
}

export default function FindingDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [finding, setFinding] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [statusSaving, setStatusSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const [generatingTest, setGeneratingTest] = useState(false)
  const [generatingPatch, setGeneratingPatch] = useState(false)

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const data = await findingsApi.get(id)
        setFinding(data.finding)
      } catch (e) {
        setError(errMsg(e))
        if (silent) toast.error(errMsg(e))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [id, toast]
  )

  useEffect(() => {
    load()
  }, [load])

  const handleStatusChange = async (e) => {
    const nextStatus = e.target.value
    if (!finding || nextStatus === finding.status) return
    const prev = finding.status
    // Optimistic update so the Select reflects the choice immediately.
    setFinding((f) => ({ ...f, status: nextStatus }))
    setStatusSaving(true)
    try {
      await findingsApi.updateStatus(id, {
        status: nextStatus,
        message: `Status changed to ${humanize(nextStatus)}`,
      })
      toast.success(`Status updated to ${humanize(nextStatus)}`)
      // Reload to pick up the new timeline event.
      await load({ silent: true })
    } catch (err) {
      setFinding((f) => ({ ...f, status: prev }))
      toast.error(errMsg(err))
    } finally {
      setStatusSaving(false)
    }
  }

  const copyRemediation = async () => {
    if (!finding?.remediation) return
    try {
      await navigator.clipboard.writeText(finding.remediation)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      toast.success('Remediation copied to clipboard')
    } catch (err) {
      toast.error('Could not copy to clipboard')
    }
  }

  const generateTest = async () => {
    setGeneratingTest(true)
    try {
      await findingsApi.generateTest(id)
      toast.success('Regression test generated')
      await load({ silent: true })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setGeneratingTest(false)
    }
  }

  const generatePatch = async () => {
    setGeneratingPatch(true)
    try {
      await findingsApi.generatePatch(id)
      toast.success('Patch suggestion generated')
      await load({ silent: true })
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setGeneratingPatch(false)
    }
  }

  if (loading) return <LoadingState />

  if (error && !finding) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link to="/findings" className="link mb-6 inline-flex items-center gap-1.5 text-sm">
          <ArrowLeft className="h-4 w-4" />
          Back to findings
        </Link>
        <EmptyState
          icon={AlertTriangle}
          title="Could not load this finding"
          description={error}
          action={
            <Button variant="secondary" onClick={() => load()}>
              Try again
            </Button>
          }
        />
      </div>
    )
  }

  if (!finding) return null

  const conf = confidenceMeta ? confidenceMeta(finding.confidence) : null
  const route = finding.affectedRoute
  const owasp = Array.isArray(finding.owaspMapping) ? finding.owaspMapping : []
  const tests = Array.isArray(finding.generatedTests) ? finding.generatedTests : []
  const patches = Array.isArray(finding.patchSuggestions) ? finding.patchSuggestions : []
  const events = Array.isArray(finding.events) ? finding.events : []
  const primaryTest = tests[0]
  const primaryPatch = patches[0]

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Breadcrumb / back */}
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Link to="/findings" className="link inline-flex items-center gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          Back to findings
        </Link>
        {finding.project ? (
          <>
            <span className="text-slate-600">/</span>
            <Link to={`/projects/${finding.project.id}`} className="link inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              {finding.project.name}
            </Link>
          </>
        ) : null}
      </div>

      {/* Header */}
      <header className="mb-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 hidden rounded-lg border border-accent-500/30 bg-accent-500/10 p-2 text-accent-400 sm:block">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold leading-tight tracking-tight text-slate-100 sm:text-2xl">
              {finding.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <SeverityBadge severity={finding.severity} />
              <FindingStatusBadge status={finding.status} />
              {finding.category ? (
                <Badge tone="accent" className="uppercase tracking-wide">
                  {humanize(finding.category)}
                </Badge>
              ) : null}
              {finding.confidence ? (
                <Badge tone="blue">
                  {conf?.label || humanize(finding.confidence)} confidence
                </Badge>
              ) : null}
              {finding.cwe ? (
                <a
                  href={`https://cwe.mitre.org/data/definitions/${String(finding.cwe).replace(/\D/g, '')}.html`}
                  target="_blank"
                  rel="noreferrer"
                  className="link inline-flex items-center gap-1 text-xs font-medium"
                >
                  CWE-{String(finding.cwe).replace(/\D/g, '')}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Description */}
          <Card>
            <CardBody className="space-y-6">
              <Section icon={ScrollText} title="Description">
                {finding.description ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                    {finding.description}
                  </p>
                ) : (
                  <p className="text-sm italic text-slate-500">No description provided.</p>
                )}
              </Section>

              <div className="border-t border-ink-700/60" />

              <Section icon={Target} title="Impact">
                {finding.impact ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                    {finding.impact}
                  </p>
                ) : (
                  <p className="text-sm italic text-slate-500">No impact assessment available.</p>
                )}
              </Section>

              <div className="border-t border-ink-700/60" />

              <Section
                icon={Wrench}
                title="Remediation"
                action={
                  finding.remediation ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={copied ? ClipboardCheck : Copy}
                      onClick={copyRemediation}
                    >
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                  ) : null
                }
              >
                {finding.remediation ? (
                  <div className="rounded-lg border border-accent-500/20 bg-accent-500/5 p-4">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                      {finding.remediation}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm italic text-slate-500">No remediation guidance available.</p>
                )}
              </Section>
            </CardBody>
          </Card>

          {/* Affected code snippet */}
          {finding.affectedCodeSnippet ? (
            <Card>
              <CardHeader title="Affected code" icon={FileCode2} subtitle={finding.affectedFilePath || undefined} />
              <CardBody>
                <MonacoCodeViewer
                  value={finding.affectedCodeSnippet}
                  language={detectLanguage(finding.affectedFilePath)}
                  filename={finding.affectedFilePath || 'snippet'}
                  height={320}
                />
              </CardBody>
            </Card>
          ) : null}

          {/* Evidence */}
          {hasEvidence(finding.evidence) ? (
            <Card>
              <CardHeader title="Evidence" icon={Bug} subtitle="Raw signals collected by the scanner" />
              <CardBody>
                <CodeBlock
                  code={jsonPretty(finding.evidence)}
                  language="json"
                  filename="evidence.json"
                  maxHeight="20rem"
                />
              </CardBody>
            </Card>
          ) : null}

          {/* Generated regression test */}
          <Card>
            <CardHeader
              title="Regression test"
              icon={FlaskConical}
              subtitle="Proves the vulnerability and guards against regressions"
              action={
                primaryTest ? (
                  <Badge tone="green">{tests.length} generated</Badge>
                ) : null
              }
            />
            <CardBody>
              {primaryTest ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
                    <span className="font-medium text-slate-200">{primaryTest.testName}</span>
                    {primaryTest.framework ? <Badge tone="neutral">{primaryTest.framework}</Badge> : null}
                    {primaryTest.status ? <Badge tone="blue">{humanize(primaryTest.status)}</Badge> : null}
                  </div>
                  <MonacoCodeViewer
                    value={primaryTest.content || ''}
                    language={detectLanguage(primaryTest.filePath, primaryTest.framework)}
                    filename={primaryTest.filePath || `${primaryTest.testName}.test.js`}
                    height={320}
                  />
                  {tests.length > 1 ? (
                    <p className="text-xs text-slate-500">
                      +{tests.length - 1} more test{tests.length - 1 === 1 ? '' : 's'} generated for this finding.
                    </p>
                  ) : null}
                </div>
              ) : (
                <EmptyState
                  icon={FlaskConical}
                  title="No regression test yet"
                  description="Generate an automated test that reproduces this vulnerability so it can never silently return."
                  action={
                    <Button icon={Sparkles} loading={generatingTest} onClick={generateTest}>
                      Generate regression test
                    </Button>
                  }
                />
              )}
            </CardBody>
          </Card>

          {/* Patch suggestion */}
          <Card>
            <CardHeader
              title="Patch suggestion"
              icon={Wrench}
              subtitle="AI-proposed fix you can review before applying"
              action={primaryPatch ? <Badge tone="accent">{patches.length} suggested</Badge> : null}
            />
            <CardBody>
              {primaryPatch ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-200">{primaryPatch.title}</p>
                      {primaryPatch.filePath ? (
                        <p className="font-mono text-xs text-slate-500">{primaryPatch.filePath}</p>
                      ) : null}
                    </div>
                    {primaryPatch.status ? <Badge tone="blue">{humanize(primaryPatch.status)}</Badge> : null}
                  </div>
                  {primaryPatch.description ? (
                    <div className="flex items-start gap-2 rounded-lg border border-ink-700/60 bg-ink-900/40 p-3 text-sm text-slate-300">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
                      <p className="whitespace-pre-wrap leading-relaxed">{primaryPatch.description}</p>
                    </div>
                  ) : null}
                  <DiffViewer
                    unifiedDiff={primaryPatch.unifiedDiff || undefined}
                    before={primaryPatch.beforeSnippet || ''}
                    after={primaryPatch.afterSnippet || ''}
                    language={detectLanguage(primaryPatch.filePath)}
                    height={320}
                  />
                  {finding.project ? (
                    <Link
                      to={`/projects/${finding.project.id}/patches`}
                      className="link inline-flex items-center gap-1.5 text-sm"
                    >
                      Review in Patch Center
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                </div>
              ) : (
                <EmptyState
                  icon={Wrench}
                  title="No patch suggested yet"
                  description="Let ForgeSec propose a concrete code change that remediates this finding."
                  action={
                    <Button icon={Sparkles} loading={generatingPatch} onClick={generatePatch}>
                      Generate patch suggestion
                    </Button>
                  }
                />
              )}
            </CardBody>
          </Card>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          {/* Status control */}
          <Card>
            <CardHeader title="Triage status" icon={CheckCircle2} />
            <CardBody className="space-y-3">
              <Select
                label="Set status"
                value={finding.status}
                options={STATUS_OPTIONS}
                onChange={handleStatusChange}
                disabled={statusSaving}
              />
              <div className="flex items-center gap-2 text-xs text-slate-500">
                {statusSaving ? (
                  <span className="inline-flex items-center gap-1.5 text-accent-400">
                    <LoadingSpinner className="!py-0" label="Saving…" />
                  </span>
                ) : (
                  <span>Changing the status is recorded in the timeline.</span>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Details / metadata */}
          <Card>
            <CardHeader title="Details" icon={Link2} />
            <CardBody className="divide-y divide-ink-700/50 py-0">
              {finding.project ? (
                <MetaRow label="Project">
                  <Link to={`/projects/${finding.project.id}`} className="link">
                    {finding.project.name}
                  </Link>
                </MetaRow>
              ) : null}
              <MetaRow label="Severity">
                <SeverityBadge severity={finding.severity} />
              </MetaRow>
              {finding.category ? (
                <MetaRow label="Category">{humanize(finding.category)}</MetaRow>
              ) : null}
              {finding.confidence ? (
                <MetaRow label="Confidence">{conf?.label || humanize(finding.confidence)}</MetaRow>
              ) : null}
              {finding.cwe ? (
                <MetaRow label="CWE">
                  <span className="font-mono">{finding.cwe}</span>
                </MetaRow>
              ) : null}
              {finding.affectedFilePath ? (
                <MetaRow label="File">
                  <span className="break-all font-mono text-xs text-slate-300">
                    {finding.affectedFilePath}
                  </span>
                </MetaRow>
              ) : null}
              {finding.createdAt ? (
                <MetaRow label="Detected">
                  <span title={formatDate(finding.createdAt)}>{timeAgo(finding.createdAt)}</span>
                </MetaRow>
              ) : null}
            </CardBody>
          </Card>

          {/* Affected route */}
          {route ? (
            <Card>
              <CardHeader title="Affected route" icon={RouteIcon} />
              <CardBody className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent" className="font-mono uppercase">
                    {route.method}
                  </Badge>
                  <code className="break-all rounded bg-ink-900/60 px-2 py-1 font-mono text-xs text-slate-300">
                    {route.path}
                  </code>
                </div>
                {finding.project ? (
                  <Link
                    to={`/projects/${finding.project.id}/routes`}
                    className="link inline-flex items-center gap-1.5 text-sm"
                  >
                    View in route map
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
              </CardBody>
            </Card>
          ) : null}

          {/* OWASP mapping */}
          {owasp.length > 0 ? (
            <Card>
              <CardHeader title="OWASP mapping" icon={ShieldAlert} />
              <CardBody>
                <div className="flex flex-wrap gap-2">
                  {owasp.map((o) => (
                    <Badge key={o.id || o.name} tone="yellow" className="max-w-full">
                      <span className="truncate">{o.name}</span>
                    </Badge>
                  ))}
                </div>
              </CardBody>
            </Card>
          ) : null}

          {/* Timeline */}
          <Card>
            <CardHeader title="Timeline" icon={History} subtitle={`${events.length} event${events.length === 1 ? '' : 's'}`} />
            <CardBody>
              {events.length === 0 ? (
                <p className="text-sm italic text-slate-500">No activity recorded yet.</p>
              ) : (
                <ol className="relative space-y-5 border-l border-ink-700/70 pl-5">
                  {events.map((ev) => (
                    <li key={ev.id} className="relative">
                      <span className="absolute -left-[1.45rem] top-1 h-2.5 w-2.5 rounded-full bg-accent-500 ring-4 ring-ink-950" />
                      <div className="flex flex-wrap items-center gap-2">
                        {ev.type ? (
                          <Badge tone="neutral" className="text-[11px] uppercase tracking-wide">
                            {humanize(ev.type)}
                          </Badge>
                        ) : null}
                        <span className="text-xs text-slate-500" title={formatDate(ev.createdAt)}>
                          {timeAgo(ev.createdAt)}
                        </span>
                      </div>
                      {ev.message ? (
                        <p className="mt-1 text-sm text-slate-300">{ev.message}</p>
                      ) : null}
                      {ev.user?.fullName ? (
                        <p className="mt-0.5 text-xs text-slate-500">by {ev.user.fullName}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  )
}
