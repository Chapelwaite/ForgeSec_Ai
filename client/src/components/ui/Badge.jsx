// Generic pill. Pass `className` for color, or use the tone presets.
const TONES = {
  neutral: 'bg-ink-700 text-slate-300',
  accent: 'bg-accent-500/15 text-accent-400 ring-1 ring-accent-500/30',
  green: 'bg-sev-low/15 text-green-400 ring-1 ring-sev-low/30',
  red: 'bg-sev-critical/15 text-red-400 ring-1 ring-sev-critical/30',
  yellow: 'bg-sev-medium/15 text-yellow-400 ring-1 ring-sev-medium/30',
  blue: 'bg-sev-info/15 text-blue-400 ring-1 ring-sev-info/30',
};

export default function Badge({ tone = 'neutral', className = '', children, dot = false }) {
  return (
    <span className={`badge ${TONES[tone] || ''} ${className}`}>
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}
