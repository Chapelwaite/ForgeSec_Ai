import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading…', className = '', full = false }) {
  return (
    <div className={`flex items-center justify-center gap-2 text-slate-400 ${full ? 'py-20' : 'py-6'} ${className}`}>
      <Loader2 className="h-5 w-5 animate-spin text-accent-400" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-ink-700/60 ${className}`} />;
}
