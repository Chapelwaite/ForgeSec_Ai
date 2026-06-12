import { SCAN_STATUS, humanize } from '../../utils/statusColor';

export default function ScanStatusBadge({ status }) {
  const cls = SCAN_STATUS[status] || 'badge bg-ink-600 text-slate-300';
  return (
    <span className={cls}>
      {status === 'RUNNING' ? <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-ring" /> : null}
      {humanize(status)}
    </span>
  );
}
