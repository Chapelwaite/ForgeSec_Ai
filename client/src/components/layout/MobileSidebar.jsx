import { X } from 'lucide-react';
import { Brand, NavItems } from './Sidebar';

export default function MobileSidebar({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute left-0 top-0 h-full w-64 border-r border-ink-700 bg-ink-900 p-4 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between">
          <Brand />
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-ink-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-6">
          <NavItems onNavigate={onClose} />
        </div>
      </div>
    </div>
  );
}
