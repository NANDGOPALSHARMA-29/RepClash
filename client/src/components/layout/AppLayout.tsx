import { Component, Suspense, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut, Cloud, CloudOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { BrandMark } from '../ui/BrandMark';
import { PRIMARY_NAV_ITEMS } from './navConfig';

// Keep navigation available if a stale installation cannot fetch a page chunk.
class PageBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="py-12 text-center space-y-4">
        <h1 className="sport text-3xl">Couldn’t load this page</h1>
        <p className="text-ink-secondary">Check your connection and reload to try again.</p>
        <button className="action" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    );
  }
}

export function AppLayout() {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const sync = useOfflineSync(user?.id);
  const { online, pendingCount, label } = sync;
  const Icon = online ? Cloud : CloudOff;
  const connection = (
    <Link to="/profile" className="flex items-center gap-2 text-xs py-2 text-ink-secondary">
      <Icon size={16} className={!online || pendingCount ? 'text-status-warn' : 'text-lime'} />
      <span role="status">
        {label}
        {pendingCount ? ' · ' + pendingCount + ' pending' : ''}
      </span>
    </Link>
  );
  return (
    <div className="min-h-svh lg:pl-60">
      <header className="lg:hidden flex justify-between items-center h-16 px-4 border-b border-line">
        <Link to="/">
          <BrandMark />
        </Link>
        {connection}
      </header>
      <aside className="fixed bottom-0 inset-x-0 lg:right-auto lg:top-0 lg:w-60 z-30 border-t lg:border-t-0 lg:border-r border-line bg-[#111512] pb-safe lg:p-5 lg:flex lg:flex-col">
        <Link className="hidden lg:block py-3 mb-10" to="/">
          <BrandMark />
        </Link>
        <nav className="grid grid-cols-5 py-1 lg:grid-cols-1 lg:gap-2" aria-label="Main">
          {PRIMARY_NAV_ITEMS.map(({ label, to, icon: Item }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                'flex flex-col lg:flex-row items-center gap-1 lg:gap-3 py-2 lg:p-3 rounded-xl font-semibold text-[11px] lg:text-sm transition-colors ' +
                (isActive
                  ? 'text-lime lg:bg-lime-dim'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface-raised')
              }
            >
              <Item size={20} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden lg:grid gap-3 mt-4 px-3">
          <Link className="action" to="/workout">
            Start Workout
          </Link>
          <Link className="text-sm text-ink-secondary" to="/history">
            Workout history
          </Link>
        </div>
        <div className="hidden lg:block mt-auto border-t border-line pt-4">
          {connection}
          <Link className="block truncate font-semibold my-2" to="/profile">
            {user?.name}
          </Link>
          <button
            className="inline-flex gap-2 py-3 text-sm text-ink-secondary hover:text-status-danger"
            onClick={() => void logout().catch(() => {})}
          >
            <LogOut size={18} />
            Log out
          </button>
        </div>
      </aside>
      <main className="max-w-6xl mx-auto px-4 sm:px-7 pt-5 pb-26 lg:p-8">
        {!online && (
          <p className="text-xs text-status-warn mb-3">
            You’re offline. Solo and Ghost saves sync on reconnect. Campaign saves need a connection.
          </p>
        )}
        {label === 'Sync completed' && (
          <div
            role="status"
            className="sync-toast fixed top-4 left-1/2 -translate-x-1/2 pointer-events-none z-40 rounded-full bg-lime text-canvas text-sm font-semibold px-5 py-3"
          >
            Workouts synced
          </div>
        )}
        <PageBoundary key={pathname}>
          <Suspense fallback={
            <div role="status" className="space-y-5 animate-pulse">
              <span className="sr-only">Loading page…</span>
              <div className="h-10 w-44 rounded-lg bg-surface-raised" />
              <div className="h-48 rounded-2xl bg-surface" />
            </div>
          }>
            <Outlet context={sync} />
          </Suspense>
        </PageBoundary>
      </main>
    </div>
  );
}
