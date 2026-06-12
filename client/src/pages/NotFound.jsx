import { Link } from 'react-router-dom';
import { ShieldAlert, Home, LayoutDashboard, Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-950 px-4 py-12">
      <div className="w-full max-w-lg text-center">
        {/* Icon badge */}
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-2xl border border-ink-700/60 bg-ink-900/60 shadow-lg shadow-accent-500/5">
          <ShieldAlert className="h-10 w-10 text-accent-400" strokeWidth={1.6} aria-hidden="true" />
        </div>

        {/* Big 404 */}
        <p className="relative select-none text-7xl font-black leading-none tracking-tighter text-transparent sm:text-8xl">
          <span className="bg-gradient-to-b from-accent-300 via-accent-400 to-accent-600 bg-clip-text">
            404
          </span>
        </p>

        {/* Message */}
        <h1 className="mt-6 text-2xl font-semibold text-slate-100 sm:text-3xl">
          This page could not be found.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-400">
          The page you are looking for may have been moved, archived, or never
          existed. Let&apos;s get you back to safe ground.
        </p>

        {/* Actions */}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/" className="btn-primary inline-flex items-center gap-2">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Go home</span>
          </Link>
          <Link
            to="/dashboard"
            className="btn-secondary inline-flex items-center gap-2"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            <span>Open dashboard</span>
          </Link>
        </div>

        {/* Footer hint */}
        <div className="mt-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ForgeSec AI &middot; AppSec Dashboard</span>
        </div>
      </div>
    </div>
  );
}
