import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Database,
  AlertTriangle,
  RotateCcw,
  KeyRound,
  Fingerprint,
  ShieldAlert,
  ShieldCheck,
  Link2,
  Search,
  FileCode2,
  Boxes,
} from 'lucide-react'

import { useToast } from '../hooks/useToast'
import { projectsApi } from '../api/projectsApi'
import { dataModelsApi } from '../api/dataModelsApi'
import { errMsg } from '../api/axios'

import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Input from '../components/ui/Input'
import EmptyState from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/LoadingSpinner'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SOURCE_TONE = {
  PRISMA: 'accent',
  SEQUELIZE: 'blue',
  MONGOOSE: 'green',
  TYPEORM: 'yellow',
  SQL: 'neutral',
  GRAPHQL: 'blue',
}

function sourceTone(source) {
  if (!source) return 'neutral'
  return SOURCE_TONE[String(source).toUpperCase()] || 'neutral'
}

function FieldRow({ field, sensitiveSet, ownershipSet }) {
  const isSensitive = sensitiveSet.has(field.name)
  const isOwnership = ownershipSet.has(field.name)

  // Sensitive takes visual priority over ownership when a field is somehow both.
  let nameClass = 'text-slate-200'
  let icon = null
  if (isSensitive) {
    nameClass = 'text-red-400'
    icon = <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
  } else if (isOwnership) {
    nameClass = 'text-accent-400'
    icon = <Fingerprint className="h-3.5 w-3.5 shrink-0 text-accent-400" />
  }

  return (
    <li
      className={`flex items-center justify-between gap-3 rounded-md px-2 py-1.5 ${
        isSensitive
          ? 'bg-sev-critical/5 ring-1 ring-sev-critical/20'
          : isOwnership
            ? 'bg-accent-500/5 ring-1 ring-accent-500/20'
            : 'hover:bg-ink-800/60'
      }`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {icon}
        <span className={`truncate font-mono text-sm ${nameClass}`} title={field.name}>
          {field.name}
        </span>
        {field.optional ? (
          <span className="shrink-0 font-mono text-xs text-slate-500" title="Optional">
            ?
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {field.isId ? (
          <span
            className="inline-flex items-center gap-0.5 rounded bg-accent-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-accent-400 ring-1 ring-accent-500/30"
            title="Primary identifier"
          >
            <KeyRound className="h-2.5 w-2.5" />
            id
          </span>
        ) : null}
        {field.isUnique ? (
          <span
            className="inline-flex items-center rounded bg-ink-700 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-300"
            title="Unique constraint"
          >
            unique
          </span>
        ) : null}
        <span className="font-mono text-xs text-slate-400" title={field.type}>
          {field.type || '—'}
        </span>
      </span>
    </li>
  )
}

function Chip({ tone = 'neutral', icon: Icon, children, title }) {
  const tones = {
    red: 'bg-sev-critical/15 text-red-400 ring-1 ring-sev-critical/30',
    accent: 'bg-accent-500/15 text-accent-400 ring-1 ring-accent-500/30',
    neutral: 'bg-ink-700 text-slate-300',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs ${
        tones[tone] || tones.neutral
      }`}
      title={title}
    >
      {Icon ? <Icon className="h-3 w-3" /> : null}
      {children}
    </span>
  )
}

function ModelCard({ model }) {
  const sensitiveSet = useMemo(
    () => new Set(model.sensitiveFields || []),
    [model.sensitiveFields]
  )
  const ownershipSet = useMemo(
    () => new Set(model.ownershipFields || []),
    [model.ownershipFields]
  )

  const fields = model.fields || []
  const relations = model.relations || []
  const sensitiveFields = model.sensitiveFields || []
  const ownershipFields = model.ownershipFields || []

  return (
    <div className="card flex flex-col p-0">
      {/* Card header */}
      <div className="flex items-start justify-between gap-3 border-b border-ink-700/60 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="rounded-lg bg-accent-500/10 p-2 text-accent-400">
            <Boxes className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-slate-100" title={model.name}>
              {model.name}
            </h3>
            {model.filePath ? (
              <p
                className="mt-0.5 flex items-center gap-1 truncate font-mono text-xs text-slate-500"
                title={model.filePath}
              >
                <FileCode2 className="h-3 w-3 shrink-0" />
                <span className="truncate">{model.filePath}</span>
              </p>
            ) : null}
          </div>
        </div>
        {model.source ? (
          <Badge tone={sourceTone(model.source)} className="shrink-0 uppercase">
            {model.source}
          </Badge>
        ) : null}
      </div>

      {/* Fields */}
      <div className="px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Fields
          </span>
          <span className="text-xs text-slate-500">{fields.length}</span>
        </div>
        {fields.length > 0 ? (
          <ul className="space-y-0.5">
            {fields.map((field, i) => (
              <FieldRow
                key={`${field.name}-${i}`}
                field={field}
                sensitiveSet={sensitiveSet}
                ownershipSet={ownershipSet}
              />
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed border-ink-700 px-2 py-3 text-center text-xs text-slate-500">
            No fields detected
          </p>
        )}
      </div>

      {/* Sensitive / Ownership / Relations */}
      <div className="mt-auto space-y-3 border-t border-ink-700/60 px-4 py-3">
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-red-400">
            <ShieldAlert className="h-3.5 w-3.5" />
            Sensitive fields
            <span className="font-normal text-slate-500">
              ({sensitiveFields.length})
            </span>
          </div>
          {sensitiveFields.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {sensitiveFields.map((f) => (
                <Chip
                  key={f}
                  tone="red"
                  icon={ShieldAlert}
                  title={`Sensitive: ${f}`}
                >
                  {f}
                </Chip>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">None flagged</p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-accent-400">
            <Fingerprint className="h-3.5 w-3.5" />
            Ownership fields
            <span className="font-normal text-slate-500">
              ({ownershipFields.length})
            </span>
          </div>
          {ownershipFields.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {ownershipFields.map((f) => (
                <Chip
                  key={f}
                  tone="accent"
                  icon={Fingerprint}
                  title={`Ownership: ${f}`}
                >
                  {f}
                </Chip>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">None flagged</p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
            <Link2 className="h-3.5 w-3.5" />
            Relations
            <span className="font-normal text-slate-500">({relations.length})</span>
          </div>
          {relations.length > 0 ? (
            <ul className="space-y-1">
              {relations.map((r, i) => (
                <li
                  key={`${r.name}-${i}`}
                  className="flex items-center justify-between gap-3 rounded-md bg-ink-800/60 px-2 py-1"
                >
                  <span
                    className="truncate font-mono text-xs text-slate-300"
                    title={r.name}
                  >
                    {r.name}
                  </span>
                  {r.type ? (
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {r.type}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">No relations detected</p>
          )}
        </div>
      </div>
    </div>
  )
}

function ModelCardSkeleton() {
  return (
    <div className="card p-0">
      <div className="flex items-center justify-between gap-3 border-b border-ink-700/60 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-40" />
          </div>
        </div>
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="space-y-2 px-4 py-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
      <div className="space-y-3 border-t border-ink-700/60 px-4 py-3">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    </div>
  )
}

function Legend() {
  return (
    <div className="panel flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
        Legend
      </span>
      <div className="flex items-center gap-2 text-sm text-slate-300">
        <ShieldAlert className="h-4 w-4 text-red-400" />
        <span>
          <span className="font-medium text-red-400">Sensitive</span> — fields holding
          secrets or PII (passwords, tokens, emails) that must never leak.
        </span>
      </div>
      <div className="flex items-center gap-2 text-sm text-slate-300">
        <Fingerprint className="h-4 w-4 text-accent-400" />
        <span>
          <span className="font-medium text-accent-400">Ownership</span> — fields tying a
          record to its owner, used to enforce access control.
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function DataModels() {
  const { id } = useParams()
  const toast = useToast()

  const [project, setProject] = useState(null)
  const [models, setModels] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError('')
    try {
      const [projectRes, modelsRes] = await Promise.all([
        projectsApi.get(id),
        dataModelsApi.list(id),
      ])
      setProject(projectRes.project || null)
      setModels(modelsRes.models || [])
    } catch (e) {
      const msg = errMsg(e)
      setError(msg)
      toast.error(msg)
      setProject(null)
      setModels([])
    } finally {
      setLoading(false)
    }
  }, [id, toast])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return models
    return models.filter((m) => {
      if (m.name?.toLowerCase().includes(q)) return true
      if (m.filePath?.toLowerCase().includes(q)) return true
      if (m.source?.toLowerCase().includes(q)) return true
      if ((m.fields || []).some((f) => f.name?.toLowerCase().includes(q))) return true
      return false
    })
  }, [models, search])

  const totals = useMemo(() => {
    let fields = 0
    let sensitive = 0
    let ownership = 0
    for (const m of models) {
      fields += (m.fields || []).length
      sensitive += (m.sensitiveFields || []).length
      ownership += (m.ownershipFields || []).length
    }
    return { models: models.length, fields, sensitive, ownership }
  }, [models])

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to={`/projects/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-accent-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to project
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="section-title flex items-center gap-2">
            <Database className="h-6 w-6 shrink-0 text-accent-400" />
            <span className="truncate">
              Data models
              {project?.name ? (
                <>
                  {' — '}
                  <span className="text-accent-400">{project.name}</span>
                </>
              ) : null}
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Detected schemas, with sensitive and ownership fields surfaced for review.
          </p>
        </div>

        {!loading && !error && models.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              {totals.models} model{totals.models === 1 ? '' : 's'}
            </Badge>
            <Badge tone="neutral">{totals.fields} fields</Badge>
            {totals.sensitive > 0 ? (
              <Badge tone="red">{totals.sensitive} sensitive</Badge>
            ) : null}
            {totals.ownership > 0 ? (
              <Badge tone="accent">{totals.ownership} ownership</Badge>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Loading */}
      {loading ? (
        <>
          <Skeleton className="h-16 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <ModelCardSkeleton key={i} />
            ))}
          </div>
        </>
      ) : error ? (
        /* Error */
        <div className="card p-0">
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load data models"
            description={error}
            action={
              <Button variant="secondary" icon={RotateCcw} onClick={load}>
                Retry
              </Button>
            }
          />
        </div>
      ) : models.length === 0 ? (
        /* Empty (no models at all) */
        <div className="card p-0">
          <EmptyState
            icon={Database}
            title="No data models detected"
            description="ForgeSec didn't find any ORM schemas or models in this project. Import a codebase with Prisma, Sequelize, Mongoose or TypeORM definitions to populate this view."
            action={
              <Button as={Link} to={`/projects/${id}`} variant="secondary">
                Back to project
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <Legend />

          {/* Search */}
          <div className="max-w-md">
            <Input
              placeholder="Filter models or fields…"
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter data models"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="card p-0">
              <EmptyState
                icon={ShieldCheck}
                title="No models match your filter"
                description="Try a different search term to see more results."
                action={
                  <Button
                    variant="secondary"
                    icon={RotateCcw}
                    onClick={() => setSearch('')}
                  >
                    Clear filter
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((model) => (
                <ModelCard key={model.id} model={model} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
