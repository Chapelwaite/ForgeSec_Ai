import { Suspense, lazy } from 'react';
import CodeBlock from './CodeBlock';
import LoadingSpinner from './LoadingSpinner';

// Lazy-load Monaco so it doesn't bloat the initial bundle. On small screens we
// fall back to the lighter CodeBlock.
const Editor = lazy(() => import('@monaco-editor/react'));

const MONACO_THEME = {
  base: 'vs-dark',
  inherit: true,
  rules: [],
  colors: { 'editor.background': '#070a12' },
};

export default function MonacoCodeViewer({ value = '', language = 'javascript', height = 360, readOnly = true, filename }) {
  return (
    <div className="overflow-hidden rounded-lg border border-ink-700">
      {filename ? (
        <div className="border-b border-ink-700 bg-ink-900/60 px-3 py-1.5 font-mono text-xs text-slate-500">{filename}</div>
      ) : null}
      <div className="hidden sm:block">
        <Suspense fallback={<LoadingSpinner label="Loading editor…" />}>
          <Editor
            height={height}
            language={language}
            value={typeof value === 'string' ? value : String(value ?? '')}
            theme="forgesec-dark"
            beforeMount={(monaco) => monaco.editor.defineTheme('forgesec-dark', MONACO_THEME)}
            options={{
              readOnly,
              minimap: { enabled: false },
              fontSize: 12,
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              automaticLayout: true,
              fontFamily: 'JetBrains Mono, monospace',
            }}
          />
        </Suspense>
      </div>
      {/* Mobile fallback */}
      <div className="sm:hidden">
        <CodeBlock code={value} language={language} />
      </div>
    </div>
  );
}
