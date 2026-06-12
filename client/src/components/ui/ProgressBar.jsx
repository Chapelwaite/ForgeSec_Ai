export default function ProgressBar({ value = 0, className = '', tone = 'accent', showLabel = false }) {
  const pct = Math.max(0, Math.min(100, value));
  const colors = {
    accent: 'bg-accent-500',
    green: 'bg-sev-low',
    yellow: 'bg-sev-medium',
    red: 'bg-sev-critical',
  };
  return (
    <div className={className}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-ink-700">
        <div className={`h-full rounded-full transition-all ${colors[tone] || colors.accent}`} style={{ width: `${pct}%` }} />
      </div>
      {showLabel ? <div className="mt-1 text-right text-xs text-slate-400">{Math.round(pct)}%</div> : null}
    </div>
  );
}
