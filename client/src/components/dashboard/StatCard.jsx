export default function StatCard({ title, value, icon: Icon, tone = 'accent', helper, trend }) {
  const tones = {
    accent: 'text-accent-400 bg-accent-500/10',
    red: 'text-red-400 bg-sev-critical/10',
    orange: 'text-orange-400 bg-sev-high/10',
    yellow: 'text-yellow-400 bg-sev-medium/10',
    green: 'text-green-400 bg-sev-low/10',
    blue: 'text-blue-400 bg-sev-info/10',
  };
  return (
    <div className="card card-hover p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-400">{title}</p>
          <p className="mt-1 text-3xl font-bold text-slate-100">{value}</p>
          {helper ? <p className="mt-1 text-xs text-slate-500">{helper}</p> : null}
        </div>
        {Icon ? (
          <div className={`rounded-lg p-2.5 ${tones[tone] || tones.accent}`}>
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
      {trend ? <div className="mt-3 text-xs text-slate-400">{trend}</div> : null}
    </div>
  );
}
