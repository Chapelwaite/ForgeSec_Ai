import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  ShieldAlert,
  GitBranch,
  Layers,
  Route as RouteIcon,
  Database,
  Bug,
  Radar,
  Activity,
  KeyRound,
  Wrench,
  FileText,
  ArrowRight,
  Lock,
  Sparkles,
  ScanSearch,
  CheckCircle2,
  Terminal,
  Github,
} from 'lucide-react'

/* ----------------------------- inline helpers ----------------------------- */

function Brand({ className = '' }) {
  return (
    <Link to="/" className={`flex items-center gap-2 group ${className}`}>
      <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/20 to-cyan-500/5 ring-1 ring-cyan-400/30 shadow-[0_0_20px_-4px_rgba(34,211,238,0.5)]">
        <ShieldCheck className="h-5 w-5 text-cyan-400" />
      </span>
      <span className="text-lg font-semibold tracking-tight text-slate-100">
        ForgeSec <span className="text-cyan-400">AI</span>
      </span>
    </Link>
  )
}

function SafetyChip({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/5 px-3 py-1 text-xs font-medium text-cyan-300 ${className}`}
    >
      <Lock className="h-3.5 w-3.5" />
      Defensive-only · scans code you own
    </span>
  )
}

function FeatureCard({ icon: Icon, title, desc }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/40 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-slate-900/70 hover:shadow-[0_0_30px_-12px_rgba(34,211,238,0.45)]">
      <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-cyan-500/10 blur-2xl transition-opacity duration-300 opacity-0 group-hover:opacity-100" />
      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800/80 ring-1 ring-slate-700 transition-colors group-hover:ring-cyan-400/40">
        <Icon className="h-5 w-5 text-cyan-400" />
      </div>
      <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-400">{desc}</p>
    </div>
  )
}

function StepCard({ step, icon: Icon, title, desc }) {
  return (
    <div className="relative rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400/20 to-cyan-500/5 text-sm font-bold text-cyan-300 ring-1 ring-cyan-400/30">
          {step}
        </span>
        <Icon className="h-5 w-5 text-slate-400" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-100">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-400">{desc}</p>
    </div>
  )
}

/* product preview — pure decoration, fake terminal + finding rows */
function PreviewPanel() {
  const findings = [
    { sev: 'CRITICAL', hex: '#f43f5e', title: 'Broken object-level authorization on /api/orders/:id', file: 'routes/orders.js' },
    { sev: 'HIGH', hex: '#fb923c', title: 'Missing role check on admin dashboard route', file: 'middleware/auth.js' },
    { sev: 'MEDIUM', hex: '#fbbf24', title: 'Sensitive fields returned in user response', file: 'controllers/user.js' },
    { sev: 'LOW', hex: '#38bdf8', title: 'Verbose error stack leaked to client', file: 'lib/errors.js' },
  ]
  return (
    <div className="relative">
      <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[2rem] bg-cyan-500/10 blur-3xl" />
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/80 shadow-2xl shadow-black/40 ring-1 ring-white/5 backdrop-blur">
        {/* window chrome */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900/60 px-4 py-3">
          <span className="h-3 w-3 rounded-full bg-rose-500/80" />
          <span className="h-3 w-3 rounded-full bg-amber-400/80" />
          <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
          <span className="ml-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Terminal className="h-3.5 w-3.5" /> forgesec — scan #128
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            COMPLETED
          </span>
        </div>

        {/* fake terminal lines */}
        <div className="space-y-1 border-b border-slate-800 px-4 py-3 font-mono text-[12px] leading-relaxed">
          <p className="text-slate-500"><span className="text-cyan-400">forgesec</span> import --github acme/checkout-api</p>
          <p className="text-slate-400">› detected stack: <span className="text-slate-200">Node 20 · Express · Prisma · Postgres</span></p>
          <p className="text-slate-400">› mapped <span className="text-slate-200">47 routes</span>, <span className="text-slate-200">12 models</span>, <span className="text-slate-200">9 middleware</span></p>
          <p className="text-slate-400">› running safe sandbox validation <span className="text-emerald-400">(no exploitation)</span> …</p>
          <p className="text-slate-200">✓ scan complete — <span className="text-rose-400">risk score 78</span> · weakest area: Access Control</p>
        </div>

        {/* finding rows */}
        <div className="divide-y divide-slate-800/70">
          {findings.map((f, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <span
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide"
                style={{ color: f.hex, backgroundColor: `${f.hex}1a` }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: f.hex }} />
                {f.sev}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-slate-200">{f.title}</p>
                <p className="truncate font-mono text-[11px] text-slate-500">{f.file}</p>
              </div>
              <ArrowRight className="ml-auto hidden h-4 w-4 shrink-0 text-slate-600 sm:block" />
            </div>
          ))}
        </div>

        {/* footer summary */}
        <div className="flex items-center gap-2 bg-slate-900/40 px-4 py-3 text-xs text-slate-400">
          <Wrench className="h-4 w-4 text-cyan-400" />
          <span className="text-slate-200">4 patch suggestions</span> ready ·
          <FileText className="h-4 w-4 text-cyan-400" />
          <span className="text-slate-200">SARIF + PDF</span> report generated
        </div>
      </div>
    </div>
  )
}

/* --------------------------------- data ---------------------------------- */

const FEATURES = [
  { icon: Github, title: 'GitHub & ZIP import', desc: 'Bring in your own repo by URL, branch, or upload a ZIP. We clone, parse and index your source.' },
  { icon: Layers, title: 'Stack detection', desc: 'Automatic language, framework, ORM and dependency fingerprinting for accurate, targeted analysis.' },
  { icon: RouteIcon, title: 'Route & middleware mapping', desc: 'Every endpoint mapped to its handler, auth, role and ownership middleware — with risk flags.' },
  { icon: Database, title: 'Data model analysis', desc: 'Models, fields and relations parsed to surface sensitive and ownership fields across your schema.' },
  { icon: Bug, title: 'SAST findings', desc: 'Static analysis for insecure patterns, secrets, and OWASP/CWE-mapped vulnerabilities with evidence.' },
  { icon: Radar, title: 'Safe DAST validation', desc: 'Sandbox dynamic checks that confirm issues without exploitation, payloads or destructive actions.' },
  { icon: Activity, title: 'IAST-lite runtime tracing', desc: 'Lightweight instrumentation traces requests through your code to validate real, reachable risk.' },
  { icon: KeyRound, title: 'Authorization test generation', desc: 'Auto-generated authz, validation and sensitive-response tests in your framework, ready to run.' },
  { icon: Wrench, title: 'Patch suggestions', desc: 'AI-proposed, review-first diffs that explain the fix — applied only when you approve them.' },
  { icon: FileText, title: 'PDF / SARIF reports', desc: 'Shareable, CI-ready reports in PDF, SARIF, JSON and CSV for your team and compliance needs.' },
]

const STEPS = [
  { step: '1', icon: GitBranch, title: 'Import', desc: 'Connect a GitHub repo or upload a ZIP. ForgeSec clones and indexes the codebase you own.' },
  { step: '2', icon: ScanSearch, title: 'Analyze', desc: 'Routes, models, middleware and dependencies are mapped, then statically analyzed for risk.' },
  { step: '3', icon: ShieldCheck, title: 'Validate safely', desc: 'Safe sandbox + IAST-lite checks confirm what is genuinely exploitable — never attacking live systems.' },
  { step: '4', icon: Wrench, title: 'Fix & report', desc: 'Get prioritized findings, generated tests, patch diffs and exportable PDF/SARIF reports.' },
]

/* -------------------------------- page ----------------------------------- */

export default function Landing() {
  return (
    <div className="min-h-screen bg-ink-950 text-slate-200">
      {/* ambient glow background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[40rem] w-[40rem] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-[30rem] w-[30rem] rounded-full bg-cyan-400/5 blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      {/* nav */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-ink-950/70 backdrop-blur">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Brand />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/60 hover:text-slate-100"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-sm font-semibold text-ink-950 shadow-[0_0_20px_-4px_rgba(34,211,238,0.6)] transition-colors hover:bg-cyan-400"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* hero */}
        <section className="mx-auto max-w-7xl px-4 pb-12 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1 text-xs font-medium text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                Autonomous AppSec, built for your own code
              </span>

              <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-slate-50 sm:text-5xl lg:text-6xl">
                Autonomous{' '}
                <span className="bg-gradient-to-r from-cyan-300 via-cyan-400 to-cyan-200 bg-clip-text text-transparent">
                  AppSec validation
                </span>{' '}
                for your own codebase.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
                ForgeSec AI imports your app, maps routes and models, runs safe sandbox
                tests, detects broken access control and insecure patterns, generates
                tests, proposes patches, and explains what developers should fix first.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-ink-950 shadow-[0_0_30px_-6px_rgba(34,211,238,0.7)] transition-colors hover:bg-cyan-400"
                >
                  Get started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800/60"
                >
                  <Terminal className="h-4 w-4 text-cyan-400" />
                  View demo login
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <SafetyChip />
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  No exploitation · sandbox-validated
                </span>
              </div>
            </div>

            <div className="lg:pl-4">
              <PreviewPanel />
            </div>
          </div>
        </section>

        {/* feature grid */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
              Everything you need to validate your AppSec posture
            </h2>
            <p className="mt-3 text-slate-400">
              From import to fix — one autonomous pipeline that understands your stack
              and proves what actually matters.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </section>

        {/* how it works */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              How it works
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
              Four steps from repo to remediation
            </h2>
          </div>

          <div className="relative mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <StepCard key={s.step} {...s} />
            ))}
          </div>
        </section>

        {/* defensive / legal safety banner */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/10 via-slate-900/40 to-slate-950 p-8 sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cyan-500/15 blur-3xl" />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 ring-1 ring-cyan-400/30">
                  <ShieldAlert className="h-6 w-6 text-cyan-400" />
                </span>
                <div>
                  <h2 className="text-xl font-bold text-slate-50">
                    Defensive-only. By design.
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
                    ForgeSec AI is built strictly for defensive security. It only analyzes
                    code you own or are explicitly authorised to test, validates issues in
                    an isolated sandbox, and never performs exploitation, attacks against
                    live systems, or destructive actions. You stay in control — patches and
                    tests are review-first and applied only on your approval.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 lg:flex-col lg:items-end">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-200">
                  <Lock className="h-3.5 w-3.5 text-cyan-400" /> Code you own or are authorised to test
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-200">
                  <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" /> Sandboxed, no exploitation
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Review-first remediation
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* final CTA */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/40 px-6 py-12 text-center sm:px-10">
            <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 w-[36rem] max-w-full rounded-full bg-cyan-500/15 blur-3xl" />
            <h2 className="relative text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
              Ship secure code with confidence.
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-slate-400">
              Import your repository and get a prioritized, validated AppSec report in
              minutes — with tests and patches you can act on today.
            </p>
            <div className="relative mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-ink-950 shadow-[0_0_30px_-6px_rgba(34,211,238,0.7)] transition-colors hover:bg-cyan-400"
              >
                Get started free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800/60"
              >
                View demo login
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* footer */}
      <footer className="border-t border-slate-800/70">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <Brand />
            <p className="text-xs text-slate-500">
              Autonomous, defensive AppSec validation for codebases you own.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-ink-950 transition-colors hover:bg-cyan-400"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-slate-700 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800/60"
            >
              Log in
            </Link>
          </div>
        </div>
        <div className="border-t border-slate-800/70">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} ForgeSec AI. All rights reserved.</p>
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
              Defensive-only · For authorised testing of your own code
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
