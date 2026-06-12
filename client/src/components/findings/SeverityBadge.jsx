import { severityMeta } from '../../utils/severityColor';

export default function SeverityBadge({ severity }) {
  const meta = severityMeta(severity);
  return (
    <span className={`badge ${meta.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}
