import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function CodeBlock({ code = '', language = 'text', filename, className = '', maxHeight = '24rem' }) {
  const [copied, setCopied] = useState(false);
  const text = typeof code === 'string' ? code : String(code ?? '');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className={`overflow-hidden rounded-lg border border-ink-700 bg-ink-950 ${className}`}>
      <div className="flex items-center justify-between border-b border-ink-700 bg-ink-900/60 px-3 py-1.5">
        <span className="font-mono text-xs text-slate-500">{filename || language}</span>
        <button onClick={copy} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200">
          {copied ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-auto p-3 text-xs leading-relaxed text-slate-300" style={{ maxHeight }}>
        <code className="font-mono">{text}</code>
      </pre>
    </div>
  );
}
