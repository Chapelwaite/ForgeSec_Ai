export default function Textarea({ label, error, className = '', id, ...props }) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="label">
          {label}
        </label>
      ) : null}
      <textarea id={id} className={`textarea ${error ? 'border-sev-critical' : ''}`} rows={4} {...props} />
      {error ? <p className="mt-1 text-xs text-red-400">{error}</p> : null}
    </div>
  );
}
