import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  User,
  Building2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  Check,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { errMsg } from '../api/axios';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PERKS = [
  'AI-driven SAST, DAST & authorization analysis',
  'Route maps, data models & risk scoring out of the box',
  'Auto-generated security tests and patch suggestions',
];

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    workspaceName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const setField = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Your full name is required.';
    if (!form.workspaceName.trim()) next.workspaceName = 'Pick a name for your workspace.';
    if (!form.email.trim()) next.email = 'Email is required.';
    else if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (!form.password) next.password = 'Password is required.';
    else if (form.password.length < 8) next.password = 'Password must be at least 8 characters.';
    if (!form.confirmPassword) next.confirmPassword = 'Please confirm your password.';
    else if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        workspaceName: form.workspaceName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      toast.success('Welcome to ForgeSec AI — your workspace is ready.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            'radial-gradient(600px circle at 15% 10%, rgba(6,182,212,0.10), transparent 45%), radial-gradient(600px circle at 90% 90%, rgba(37,99,235,0.10), transparent 45%)',
        }}
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4 py-10 lg:py-16">
        <div className="grid w-full items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
          {/* Brand / value panel */}
          <div className="hidden flex-col gap-8 lg:flex">
            <Link to="/" className="inline-flex w-fit items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-accent-600/40 bg-accent-600/15 shadow-glow">
                <ShieldCheck className="h-5 w-5 text-accent-400" />
              </span>
              <span className="text-lg font-semibold tracking-tight text-slate-100">
                ForgeSec <span className="text-accent-400">AI</span>
              </span>
            </Link>

            <div className="space-y-3">
              <h1 className="text-3xl font-semibold tracking-tight text-slate-100">
                Ship secure code, faster.
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-slate-400">
                Forge a new workspace and let ForgeSec AI continuously hunt for application
                security flaws across your codebase — then fix them.
              </p>
            </div>

            <ul className="space-y-3">
              {PERKS.map((perk) => (
                <li key={perk} className="flex items-start gap-3 text-sm text-slate-300">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-600/15 text-accent-400">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
          </div>

          {/* Form card */}
          <div className="w-full">
            {/* Mobile brand header */}
            <Link
              to="/"
              className="mb-6 flex items-center justify-center gap-2.5 lg:hidden"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-accent-600/40 bg-accent-600/15 shadow-glow">
                <ShieldCheck className="h-5 w-5 text-accent-400" />
              </span>
              <span className="text-lg font-semibold tracking-tight text-slate-100">
                ForgeSec <span className="text-accent-400">AI</span>
              </span>
            </Link>

            <div className="card mx-auto w-full max-w-md p-6 sm:p-8">
              <div className="mb-6 space-y-1">
                <h2 className="text-xl font-semibold tracking-tight text-slate-100">
                  Create your account
                </h2>
                <p className="text-sm text-slate-400">
                  Set up your team workspace in under a minute.
                </p>
              </div>

              <form onSubmit={onSubmit} noValidate className="space-y-4">
                <Input
                  id="fullName"
                  label="Full name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  icon={User}
                  value={form.fullName}
                  onChange={setField('fullName')}
                  error={errors.fullName}
                  disabled={submitting}
                />

                <Input
                  id="workspaceName"
                  label="Workspace name"
                  type="text"
                  autoComplete="organization"
                  placeholder="Acme Security"
                  icon={Building2}
                  value={form.workspaceName}
                  onChange={setField('workspaceName')}
                  error={errors.workspaceName}
                  disabled={submitting}
                />

                <Input
                  id="email"
                  label="Work email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  icon={Mail}
                  value={form.email}
                  onChange={setField('email')}
                  error={errors.email}
                  disabled={submitting}
                />

                <div className="relative">
                  <Input
                    id="password"
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    icon={Lock}
                    value={form.password}
                    onChange={setField('password')}
                    error={errors.password}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    disabled={submitting}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-[34px] text-slate-500 transition hover:text-slate-300 disabled:opacity-50"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <div className="relative">
                  <Input
                    id="confirmPassword"
                    label="Confirm password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    icon={Lock}
                    value={form.confirmPassword}
                    onChange={setField('confirmPassword')}
                    error={errors.confirmPassword}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    disabled={submitting}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-[34px] text-slate-500 transition hover:text-slate-300 disabled:opacity-50"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  icon={UserPlus}
                  loading={submitting}
                  className="w-full"
                >
                  {submitting ? 'Creating workspace…' : 'Create workspace'}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-slate-400">
                Already have an account?{' '}
                <Link to="/login" className="link font-medium">
                  Sign in
                </Link>
              </p>
            </div>

            <p className="mt-6 text-center text-xs text-slate-500">
              By creating an account you agree to our security testing terms.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
