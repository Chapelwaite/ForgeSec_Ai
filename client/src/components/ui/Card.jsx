export default function Card({ className = '', hover = false, children, ...props }) {
  return (
    <div className={`card ${hover ? 'card-hover' : ''} ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-ink-700/60 px-5 py-4">
      <div className="flex items-center gap-3">
        {Icon ? (
          <div className="rounded-lg bg-accent-500/10 p-2 text-accent-400">
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
        <div>
          <h3 className="font-semibold text-slate-100">{title}</h3>
          {subtitle ? <p className="text-sm text-slate-400">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className = '', children }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
