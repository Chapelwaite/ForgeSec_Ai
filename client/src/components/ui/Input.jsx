export default function Input({ label, error, className = '', id, icon: Icon, ...props }) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="label">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {Icon ? <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /> : null}
        <input id={id} className={`input ${Icon ? 'pl-9' : ''} ${error ? 'border-sev-critical' : ''}`} {...props} />
      </div>
      {error ? <p className="mt-1 text-xs text-red-400">{error}</p> : null}
    </div>
  );
}
