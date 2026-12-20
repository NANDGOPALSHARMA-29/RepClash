import { Link, NavLink, Outlet } from 'react-router-dom';
import { CloudUpload, Loader2, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOfflineSync } from '../../hooks/useOfflineSync';
import { BrandMark } from '../ui/BrandMark';
import { PRIMARY_NAV_ITEMS } from './navConfig';

export function AppLayout() {
  const { user } = useAuth();
  const { online, syncing, pendingCount } = useOfflineSync(Boolean(user));

  return (
    <div className="min-h-svh flex bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-line bg-surface/60 backdrop-blur-sm">
        <div className="flex h-16 items-center px-6 border-b border-line">
          <Link to="/" className="focus-visible:outline-2 focus-visible:outline-lime rounded-md">
            <BrandMark />
          </Link>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="Primary navigation">
          {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon, accent }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  isActive
                    ? accent
                      ? 'bg-lime text-canvas font-semibold'
                      : 'bg-lime-dim text-lime border border-lime-border'
                    : accent
                      ? 'text-ink bg-surface-raised border border-line hover:border-lime-border hover:text-lime'
                      : 'text-ink-secondary hover:text-ink hover:bg-surface-raised border border-transparent',
                ].join(' ')
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={2} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-line">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised border border-line px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink truncate">{user?.name ?? 'Athlete'}</p>
              <p className="text-[11px] text-ink-muted truncate">
                {!online
                  ? pendingCount > 0
                    ? `Offline · ${pendingCount} pending`
                    : 'Offline mode'
                  : syncing
                    ? 'Syncing workouts…'
                    : pendingCount > 0
                      ? `${pendingCount} pending sync`
                      : user?.email ?? 'Signed out'}
              </p>
            </div>
            {!online ? (
              <WifiOff className="h-4 w-4 text-status-warn shrink-0" aria-label="Offline" />
            ) : syncing ? (
              <Loader2 className="h-4 w-4 text-lime animate-spin shrink-0" aria-label="Syncing" />
            ) : pendingCount > 0 ? (
              <CloudUpload className="h-4 w-4 text-status-warn shrink-0" aria-label="Pending sync" />
            ) : (
              <Wifi className="h-4 w-4 text-status-ok shrink-0" aria-label="Online" />
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between px-4 border-b border-line bg-canvas/90 backdrop-blur-md pt-safe">
          <Link to="/" className="focus-visible:outline-2 focus-visible:outline-lime rounded-md">
            <BrandMark />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-line px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
            <span
              className={[
                'h-1.5 w-1.5 rounded-full',
                !online ? 'bg-status-warn' : syncing ? 'bg-lime animate-pulse' : 'bg-status-ok',
              ].join(' ')}
            />
            {!online ? 'Offline' : syncing ? 'Syncing' : pendingCount > 0 ? `${pendingCount} Pending` : 'Synced'}
          </span>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 lg:py-8">
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 backdrop-blur-md pb-safe"
          aria-label="Mobile navigation"
        >
          <div className="grid grid-cols-4 max-w-lg mx-auto px-2 pt-2">
            {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon, accent }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  [
                    'flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors',
                    isActive
                      ? 'text-lime'
                      : 'text-ink-muted hover:text-ink-secondary',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={[
                        'flex h-8 w-12 items-center justify-center rounded-full transition-colors',
                        isActive
                          ? accent
                            ? 'bg-lime text-canvas'
                            : 'bg-lime-dim text-lime'
                          : '',
                      ].join(' ')}
                    >
                      <Icon className="h-4.5 w-4.5" strokeWidth={isActive ? 2.25 : 1.9} />
                    </span>
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
