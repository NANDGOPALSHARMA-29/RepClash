import { Component, Suspense, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Cloud, CloudOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { Logo } from '../ui/Logo';
import { ARENA, PRIMARY_NAV_ITEMS } from './navConfig';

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
        <button className="action" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </div>
    );
  }
}

export function AppLayout() {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const training = pathname.startsWith('/workout');
  const { user } = useAuth();
  const arena = ARENA.some((item) => item.to === pathname);
  const section = arena || pathname === '/clash/live'
    ? '/clash'
    : pathname.startsWith('/players')
      ? '/activity'
      : ['/history', '/settings'].includes(pathname)
        ? '/profile'
        : pathname.startsWith('/workout')
          ? '/workout'
          : pathname;
  const sync = useOfflineSync(user?.id);
  const { online, pendingCount, label } = sync;
  const Icon = online ? Cloud : CloudOff;
  const connection = (
    <Link to="/settings" className="flex items-center gap-2 text-xs py-2 text-ink-secondary">
      <Icon size={16} className={!online || pendingCount ? 'text-status-warn' : 'text-lime'} />
      <span role="status">
        {label}
        {pendingCount ? ' · ' + pendingCount + ' pending' : ''}
      </span>
    </Link>
  );
  return (
    <div
      className={
        'app-shell min-h-svh lg:pl-60' + (pathname.startsWith('/workout') ? ' training' : '')
      }
    >
      <header className="lg:hidden flex justify-between items-center h-16 px-4 border-b border-line">
        <Link to="/">
          <Logo />
        </Link>
        {!online || pendingCount || pathname.startsWith('/workout') ? (
          connection
        ) : (
          <Link to="/history" className="text-sm font-semibold py-3 text-ink-secondary">
            History
          </Link>
        )}
      </header>
      <aside className="fixed bottom-0 inset-x-0 lg:right-auto lg:top-0 lg:w-60 z-30 border-t lg:border-t-0 lg:border-r border-line bg-surface pb-safe lg:p-5 lg:flex lg:flex-col">
        <Link className="hidden lg:block py-3 mb-10" to="/">
          <Logo />
        </Link>
        <nav className="grid grid-cols-5 py-1 lg:grid-cols-1 lg:gap-2" aria-label="Main">
          {PRIMARY_NAV_ITEMS.map(({ label, to, icon: Item, accent }) => (
            <Link
              key={to}
              to={to}
              aria-current={section === to ? 'page' : undefined}
              className={'primary-tab' + (accent ? ' train-tab' : '')}
            >
              <motion.span whileTap={reduced || training ? undefined : { scale: 0.9 }}>
                <Item size={21} strokeWidth={2.1} />
              </motion.span>
              {label}
              {section === to && !training && !reduced && (
                <motion.i
                  className="tab-mark"
                  layoutId="primary-mark"
                  transition={{ duration: 0.17 }}
                />
              )}
            </Link>
          ))}
        </nav>
        <div className="hidden lg:grid gap-3 mt-auto border-t border-line pt-4">
          <Link className="text-sm text-ink-secondary" to="/history">
            Workout history
          </Link>
          {connection}
          <Link className="truncate font-semibold" to="/profile">
            {user?.name}
          </Link>
        </div>
      </aside>
      <main className="max-w-6xl mx-auto px-4 sm:px-7 pt-5 pb-[calc(7rem+env(safe-area-inset-bottom))] lg:p-8">
        {!online && (
          <p className="text-xs text-status-warn mb-3">
            You’re offline. Solo and Ghost saves sync on reconnect. Campaign saves need a
            connection.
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
        {arena && (
          <nav
            aria-label="Arena"
            className="arena-tabs grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1 mb-6"
          >
            {ARENA.map(({ to, label }) => (
              <NavLink key={to} to={to}>
                {pathname === to && !reduced && (
                  <motion.span
                    className="arena-indicator"
                    layoutId="arena-tab"
                    transition={{ duration: 0.17 }}
                  />
                )}
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <PageBoundary key={pathname}>
          <Suspense
            fallback={
              <div role="status" className="space-y-5 animate-pulse">
                <span className="sr-only">Loading page…</span>
                <div className="h-10 w-44 rounded-lg bg-surface-raised" />
                <div className="h-48 rounded-2xl bg-surface" />
              </div>
            }
          >
            {training ? (
              <Outlet context={sync} />
            ) : (
              <motion.div
                className="page-content"
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                <Outlet context={sync} />
              </motion.div>
            )}
          </Suspense>
        </PageBoundary>
      </main>
    </div>
  );
}
