// Severity → tailwind class fragments + hex (for charts).
export const SEVERITY_META = {
  CRITICAL: { label: 'Critical', hex: '#dc2626', badge: 'bg-sev-critical/15 text-red-400 ring-1 ring-sev-critical/30', dot: 'bg-sev-critical' },
  HIGH: { label: 'High', hex: '#ea580c', badge: 'bg-sev-high/15 text-orange-400 ring-1 ring-sev-high/30', dot: 'bg-sev-high' },
  MEDIUM: { label: 'Medium', hex: '#ca8a04', badge: 'bg-sev-medium/15 text-yellow-400 ring-1 ring-sev-medium/30', dot: 'bg-sev-medium' },
  LOW: { label: 'Low', hex: '#16a34a', badge: 'bg-sev-low/15 text-green-400 ring-1 ring-sev-low/30', dot: 'bg-sev-low' },
  INFO: { label: 'Info', hex: '#2563eb', badge: 'bg-sev-info/15 text-blue-400 ring-1 ring-sev-info/30', dot: 'bg-sev-info' },
};

export const SEVERITY_ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];

export function severityMeta(sev) {
  return SEVERITY_META[sev] || SEVERITY_META.INFO;
}

export function confidenceMeta(conf) {
  return (
    { HIGH: 'text-green-400', MEDIUM: 'text-yellow-400', LOW: 'text-slate-400' }[conf] || 'text-slate-400'
  );
}
