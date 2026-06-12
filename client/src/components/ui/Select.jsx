export default function Select({ label, error, className = '', id, options = [], placeholder, children, ...props }) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="label">
          {label}
        </label>
      ) : null}
      <select id={id} className={`select ${error ? 'border-sev-critical' : ''}`} {...props}>
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((o) =>
          typeof o === 'string' ? (
            <option key={o} value={o}>
              {o}
            </option>
          ) : (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          )
        )}
        {children}
      </select>
      {error ? <p className="mt-1 text-xs text-red-400">{error}</p> : null}
    </div>
  );
}
