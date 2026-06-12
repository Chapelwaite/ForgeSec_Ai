import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShieldCheck, Mail, Lock, LogIn, Sparkles, AlertCircle } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { errMsg } from '../api/axios'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'

const DEMO_EMAIL = 'demo@forgesec.dev'
const DEMO_PASSWORD = 'password123'

export default function Login() {
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  const validate = () => {
    const errs = {}
    if (!email.trim()) errs.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      errs.email = 'Enter a valid email address'
    if (!password) errs.password = 'Password is required'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!validate()) return

    setSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      toast.success('Welcome back to ForgeSec AI')
      navigate('/dashboard')
    } catch (err) {
      const msg = errMsg(err)
      setError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const useDemo = () => {
    setEmail(DEMO_EMAIL)
    setPassword(DEMO_PASSWORD)
    setFieldErrors({})
    setError('')
    toast.success('Demo credentials filled in')
  }

  return (
    <div className="min-h-screen bg-ink-950 flex items-center justify-center px-4 py-10">
      {/* Ambient backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-accent-500/10 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-cyan-500/5 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #67e8f9 1px, transparent 1px), linear-gradient(to bottom, #67e8f9 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      <div className="relative w-full max-w-md">
        {/* Brand header */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-accent-500/30 bg-accent-500/10 shadow-lg shadow-accent-500/10">
            <ShieldCheck className="h-7 w-7 text-accent-400" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
            ForgeSec <span className="text-accent-400">AI</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Sign in to your AppSec workspace
          </p>
        </div>

        {/* Auth card */}
        <div className="card p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
              disabled={submitting}
              autoFocus
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              disabled={submitting}
            />

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              icon={LogIn}
              loading={submitting}
              className="w-full justify-center"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          {/* Demo credentials hint */}
          <div className="mt-6 rounded-lg border border-ink-700/60 bg-ink-900/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-accent-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Demo access
                </div>
                <p className="mt-1.5 text-sm text-slate-400">
                  <span className="font-mono text-slate-300">{DEMO_EMAIL}</span>
                  <span className="mx-1 text-slate-600">/</span>
                  <span className="font-mono text-slate-300">{DEMO_PASSWORD}</span>
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={useDemo}
                disabled={submitting}
              >
                Use demo
              </Button>
            </div>
          </div>
        </div>

        {/* Footer link */}
        <p className="mt-6 text-center text-sm text-slate-400">
          Need an account?{' '}
          <Link to="/register" className="link font-medium">
            Register
          </Link>
        </p>
      </div>
    </div>
  )
}
