import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-700 px-6 py-12 text-center ${className}`}>
      <div className="mb-3 rounded-full bg-ink-700/60 p-3 text-slate-400">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="font-semibold text-slate-200">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-slate-400">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
