import { FINDING_STATUS, humanize } from '../../utils/statusColor';

export default function FindingStatusBadge({ status }) {
  return <span className={FINDING_STATUS[status] || 'badge bg-ink-600 text-slate-300'}>{humanize(status)}</span>;
}
