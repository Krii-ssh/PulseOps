import {
  Activity,
  AlertTriangle,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Server,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/runbooks', label: 'Runbooks', icon: BookOpen },
];

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      <aside className="flex w-60 shrink-0 flex-col border-r border-zinc-800/80 bg-[#111113]">
        <div className="flex items-center gap-2.5 border-b border-zinc-800/80 px-4 py-3.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-zinc-800/80 bg-[#09090b]">
            <Activity className="h-3.5 w-3.5 text-zinc-100" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-zinc-100">PulseOps</span>
          <span className="ml-auto rounded-md border border-zinc-800/80 bg-[#09090b] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            SRE
          </span>
        </div>

        <nav className="flex-1 space-y-0.5 p-2.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-800/80 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-200'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-zinc-800/80 p-3">
          <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-zinc-200">
                {user?.name || 'Responder'}
              </p>
              <p className="truncate font-mono text-[11px] text-zinc-500">
                {user?.role || 'responder'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-zinc-800/80 bg-[#09090b] px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto px-6 py-6">
        <Outlet />
      </main>
    </div>
  );
}
