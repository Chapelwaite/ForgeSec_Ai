// Controlled tab bar. `tabs` = [{ key, label, icon?, count? }].
export default function Tabs({ tabs = [], active, onChange, className = '' }) {
  return (
    <div className={`flex gap-1 overflow-x-auto border-b border-ink-700 ${className}`}>
      {tabs.map((t) => {
        const isActive = t.key === active;
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            onClick={() => onChange?.(t.key)}
            className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'border-accent-500 text-accent-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {Icon ? <Icon className="h-4 w-4" /> : null}
            {t.label}
            {t.count != null ? (
              <span className="rounded-full bg-ink-700 px-1.5 py-0.5 text-xs text-slate-300">{t.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
