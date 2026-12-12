import {
  AlertTriangle,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/runbooks', label: 'Runbooks', icon: BookOpen },
];

export function PulseOpsMark({ className = 'h-5 w-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-[var(--p-hairline-strong)]"
      />
      <path
        d="M5 12.5H8.2L10.3 7.5L13.4 16.5L15.7 11.2L16.9 12.5H19"
        stroke="#9fc7b8"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navLinks = (onNavigate) => (
    <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-2.5">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `relative flex min-h-11 items-center gap-2.5 rounded-[var(--r-sm)] px-3 py-2 text-xs font-medium transition-colors md:min-h-9 ${
              isActive
                ? 'bg-[#161c1a] text-[#e3e2da] before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-[#9fc7b8]'
                : 'text-[#8e948d] hover:bg-[#161c1a]/60 hover:text-[#e3e2da]'
            }`
          }
        >
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  const accountFooter = (
    <div className="border-t border-[var(--p-hairline)] p-3">
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#e3e2da]">
            {user?.name || 'Responder'}
          </p>
          <p className="truncate font-mono text-[11px] uppercase tracking-wider text-[#8e948d]">
            {user?.role || 'responder'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-1.5 py-0.5 font-mono text-[10px] text-[#9fc7b8]">
          <span className="sre-live-dot h-1.5 w-1.5 rounded-full bg-[#9fc7b8]" />
          LIVE
        </span>
      </div>
      <button
        type="button"
        onClick={logout}
        className="sre-btn-secondary flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-3 py-1.5 text-xs font-medium text-[#8e948d] hover:text-[#e3e2da] md:min-h-8"
      >
        <LogOut className="h-3.5 w-3.5" />
        Sign out
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#161c1a] text-[#e3e2da] md:flex-row">
      {/* Desktop rail */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[var(--p-hairline)] bg-[#1f2725] md:flex">
        <div className="flex items-center gap-2.5 border-b border-[var(--p-hairline)] px-4 py-3.5">
          <PulseOpsMark className="h-6 w-6 shrink-0" />
          <span className="text-sm font-semibold tracking-tight text-[#e3e2da]">PulseOps</span>
          <span className="ml-auto rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#8e948d]">
            SRE
          </span>
        </div>

        {navLinks()}
        {accountFooter}
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--p-hairline)] bg-[#1f2725] px-4 md:hidden">
        <div className="flex items-center gap-2.5">
          <PulseOpsMark className="h-6 w-6 shrink-0" />
          <span className="text-sm font-semibold tracking-tight text-[#e3e2da]">PulseOps</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={mobileNavOpen}
          className="sre-btn-secondary flex h-11 w-11 items-center justify-center rounded-[var(--r-sm)] border border-[var(--p-hairline)] bg-[#161c1a] text-[#e3e2da]"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/75 md:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--p-hairline)] bg-[#1f2725]"
          >
            <div className="flex h-14 items-center justify-between border-b border-[var(--p-hairline)] px-4">
              <div className="flex items-center gap-2.5">
                <PulseOpsMark className="h-6 w-6 shrink-0" />
                <span className="text-sm font-semibold tracking-tight text-[#e3e2da]">PulseOps</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-[var(--r-sm)] text-[#8e948d] hover:bg-[#161c1a] hover:text-[#e3e2da]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {navLinks(() => setMobileNavOpen(false))}
            {accountFooter}
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
        <Outlet />
      </main>
    </div>
  );
}
