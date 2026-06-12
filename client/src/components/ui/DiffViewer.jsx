import { Suspense, lazy } from 'react';
import LoadingSpinner from './LoadingSpinner';

const DiffEditor = lazy(() => import('@monaco-editor/react').then((m) => ({ default: m.DiffEditor })));

const THEME = { base: 'vs-dark', inherit: true, rules: [], colors: { 'editor.background': '#070a12' } };

// Shows a before/after diff. If a unifiedDiff string is provided, render it as
// a coloured patch; otherwise use the Monaco side-by-side diff editor.
export default function DiffViewer({ before = '', after = '', unifiedDiff, language = 'javascript', height = 360 }) {
  if (unifiedDiff) {
    return (
      <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-950">
        <pre className="overflow-auto p-3 text-xs leading-relaxed" style={{ maxHeight: height }}>
          {unifiedDiff.split('\n').map((line, i) => {
            let cls = 'text-slate-400';
            if (line.startsWith('+') && !line.startsWith('+++')) cls = 'text-green-400 bg-green-500/10';
            else if (line.startsWith('-') && !line.startsWith('---')) cls = 'text-red-400 bg-red-500/10';
            else if (line.startsWith('@@')) cls = 'text-accent-400';
            return (
              <div key={i} className={`font-mono ${cls}`}>
                {line || ' '}
              </div>
            );
          })}
        </pre>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700">
      <div className="hidden sm:block">
        <Suspense fallback={<LoadingSpinner label="Loading diff…" />}>
          <DiffEditor
            height={height}
            language={language}
            original={before || ''}
            modified={after || ''}
            theme="forgesec-dark"
            beforeMount={(monaco) => monaco.editor.defineTheme('forgesec-dark', THEME)}
            options={{ readOnly: true, renderSideBySide: false, minimap: { enabled: false }, fontSize: 12, automaticLayout: true }}
          />
        </Suspense>
      </div>
      <div className="space-y-2 p-2 sm:hidden">
        <div className="rounded bg-red-500/10 p-2 font-mono text-xs text-red-300">{before}</div>
        <div className="rounded bg-green-500/10 p-2 font-mono text-xs text-green-300">{after}</div>
      </div>
    </div>
  );
}
