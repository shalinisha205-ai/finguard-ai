import { useState } from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard, ArrowLeftRight, ShieldAlert, Bot, PiggyBank, Target,
  BarChart3, CalendarDays, FileText, Bell, Settings, LogOut, Menu, X,
  Sun, Moon, ShieldCheck, User as UserIcon, Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/cn';

const nav = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/app/fraud', label: 'AI Fraud Detection', icon: ShieldAlert },
  { to: '/app/finbot', label: 'FinBot Assistant', icon: Bot },
  { to: '/app/budgets', label: 'Budget Planner', icon: PiggyBank },
  { to: '/app/goals', label: 'Savings Goals', icon: Target },
  { to: '/app/analytics', label: 'Spending Analytics', icon: BarChart3 },
  { to: '/app/calendar', label: 'Financial Calendar', icon: CalendarDays },
  { to: '/app/reports', label: 'Reports', icon: FileText },
];

const secondaryNav = [
  { to: '/app/notifications', label: 'Notifications', icon: Bell },
  { to: '/app/profile', label: 'Profile', icon: UserIcon },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { notifications } = useData();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const unread = notifications.filter((n) => !n.is_read).length;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <ShieldCheck size={20} />
        </div>
        <div>
          <p className="text-lg font-bold leading-none text-slate-900 dark:text-white">FinGuard</p>
          <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Financial Companion</p>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setOpen(false)}
            className={({ isActive }) => cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
              isActive
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
            )}
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
        <div className="my-3 border-t border-slate-200 dark:border-slate-800" />
        {secondaryNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setOpen(false)}
            className={({ isActive }) => cn(
              'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition',
              isActive
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
            )}
          >
            <span className="flex items-center gap-3">
              <Icon size={18} />
              {label}
            </span>
            {to === '/app/notifications' && unread > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">{unread}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            {(preferences_name(user) ?? 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{preferences_name(user) ?? 'My Account'}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
          <button
            onClick={async () => { await signOut(); navigate('/'); }}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-slate-800"
            title="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block">
        {sidebar}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-72 bg-white shadow-2xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80 sm:px-6">
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 sm:flex">
            <Sparkles size={13} />
            Demo mode — sample analysis, not financial advice
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={toggleTheme} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800" title="Toggle theme">
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button onClick={() => navigate('/app/notifications')} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800" title="Notifications">
              <Bell size={18} />
              {unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500" />}
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 pb-16 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function preferences_name(user: { email?: string; user_metadata?: Record<string, unknown> } | null): string | null {
  const meta = user?.user_metadata as { display_name?: string } | undefined;
  if (meta?.display_name) return meta.display_name;
  return user?.email?.split('@')[0] ?? null;
}
