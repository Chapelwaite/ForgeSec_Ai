import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, LogOut, ChevronDown, User } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export default function Topbar({ onOpenMobile, title }) {
  const { user, workspace, role, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink-700/70 bg-ink-900/80 px-4 backdrop-blur">
      <div className="flex items-center gap-3">
        <button onClick={onOpenMobile} className="rounded-lg p-1.5 text-slate-400 hover:bg-ink-700 lg:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-base font-semibold text-slate-100">{title || 'ForgeSec AI'}</h1>
          {workspace ? <p className="text-xs text-slate-500">{workspace.name}</p> : null}
        </div>
      </div>

      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ink-700/60"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-500/20 text-sm font-semibold text-accent-400">
            {initials}
          </div>
          <div className="hidden text-left sm:block">
            <div className="text-sm font-medium text-slate-200">{user?.fullName}</div>
            <div className="text-[11px] text-slate-500">{role}</div>
          </div>
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </button>

        {menuOpen ? (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 z-20 mt-2 w-52 rounded-lg border border-ink-700 bg-ink-800 p-1.5 shadow-xl animate-fade-in">
              <div className="border-b border-ink-700 px-3 py-2">
                <p className="truncate text-sm text-slate-200">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/settings');
                }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-ink-700"
              >
                <User className="h-4 w-4" /> Profile & settings
              </button>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-red-400 hover:bg-ink-700"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </>
        ) : null}
      </div>
    </header>
  );
}
