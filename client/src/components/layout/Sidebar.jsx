import { NavLink } from 'react-router-dom';
import { LayoutDashboard, FolderGit2, ScanLine, ShieldAlert, FileText, Settings, ScrollText, ShieldCheck } from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/scans', label: 'Scans', icon: ScanLine },
  { to: '/findings', label: 'Findings', icon: ShieldAlert },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function NavItems({ onNavigate }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? 'bg-accent-500/10 text-accent-400 ring-1 ring-accent-500/20'
                  : 'text-slate-400 hover:bg-ink-700/60 hover:text-slate-200'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

export function Brand() {
  return (
    <div className="flex items-center gap-2 px-2 py-1">
      <div className="rounded-lg bg-accent-500/15 p-1.5 text-accent-400">
        <ShieldCheck className="h-5 w-5" />
      </div>
      <div>
        <div className="font-bold tracking-tight text-slate-100">ForgeSec AI</div>
        <div className="text-[10px] uppercase tracking-wider text-slate-500">AppSec validation</div>
      </div>
    </div>
  );
}

export default function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-ink-700/70 bg-ink-900/60 px-3 py-4 lg:flex">
      <Brand />
      <div className="mt-6 flex-1">
        <NavItems />
      </div>
      <div className="rounded-lg border border-ink-700/70 bg-ink-800/60 p-3 text-xs text-slate-500">
        <p className="flex items-center gap-1.5 font-medium text-slate-400">
          <ScrollText className="h-3.5 w-3.5" /> Defensive-only
        </p>
        <p className="mt-1">Analyses code you own or are authorised to test. No exploitation.</p>
      </div>
    </aside>
  );
}
