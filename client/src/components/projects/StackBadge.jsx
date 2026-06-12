import { Boxes, Database, Layout, Server } from 'lucide-react';

// Renders the detectedStack JSON as a row of small chips.
export default function StackBadge({ stack }) {
  if (!stack || typeof stack !== 'object') {
    return <span className="text-xs text-slate-500">Stack not detected</span>;
  }
  const chips = [
    stack.backend && { icon: Server, label: stack.backend },
    stack.frontend && { icon: Layout, label: stack.frontend },
    stack.orm && { icon: Database, label: stack.orm },
    stack.language && { icon: Boxes, label: stack.language },
  ].filter(Boolean);

  if (!chips.length) return <span className="text-xs text-slate-500">Stack not detected</span>;

  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((c, i) => {
        const Icon = c.icon;
        return (
          <span key={i} className="badge bg-ink-700 text-slate-300">
            <Icon className="h-3 w-3" />
            {c.label}
          </span>
        );
      })}
    </div>
  );
}
