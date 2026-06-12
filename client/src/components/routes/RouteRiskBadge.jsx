import { AlertTriangle, ShieldCheck } from 'lucide-react';

const FLAG_LABELS = {
  MUTATION_WITHOUT_AUTH_EVIDENCE: 'No auth',
  ADMIN_ROUTE_WITHOUT_ROLE_EVIDENCE: 'No role check',
  MISSING_OWNERSHIP_CHECK: 'No ownership',
  USES_CLIENT_SUPPLIED_USERID: 'Client userId',
  RETURNS_SENSITIVE_FIELDS: 'Sensitive data',
  MUTATION_WITHOUT_VALIDATION_EVIDENCE: 'No validation',
  SENSITIVE_ROUTE: 'Sensitive',
};

export default function RouteRiskBadge({ flags = [] }) {
  if (!flags.length) {
    return (
      <span className="badge bg-sev-low/15 text-green-400 ring-1 ring-sev-low/30">
        <ShieldCheck className="h-3 w-3" /> OK
      </span>
    );
  }
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <span key={f} className="badge bg-sev-high/15 text-orange-400 ring-1 ring-sev-high/30">
          <AlertTriangle className="h-3 w-3" />
          {FLAG_LABELS[f] || f}
        </span>
      ))}
    </div>
  );
}
