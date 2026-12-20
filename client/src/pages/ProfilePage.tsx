import { useNavigate } from 'react-router-dom';
import { HardDrive, Lock, LogOut, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { useOfflineSync } from '../hooks/useOfflineSync';

export function ProfilePage() {
  const { user, logout } = useAuth();
  const { online, syncing, pendingCount, triggerSync } = useOfflineSync(Boolean(user));
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none text-ink">
            Profile
          </h1>
          <Badge tone={user ? 'ok' : 'neutral'}>{user ? 'Authenticated' : 'Guest'}</Badge>
        </div>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Manage your REP-CLASH account, privacy, and offline sync settings.
        </p>
      </div>

      <Card padding="lg" className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-lime-dim border border-lime-border text-lime">
            <User className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-ink truncate">
              {user ? user.name : 'Athlete'}
            </h2>
            <p className="text-sm text-ink-muted truncate">{user ? user.email : 'Not signed in'}</p>
          </div>
        </div>
        {user ? (
          <Button variant="danger" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Log out
          </Button>
        ) : null}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card padding="lg" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-lime-dim border border-lime-border text-lime">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <Badge tone="ok">Protected</Badge>
          </div>
          <h3 className="text-sm font-semibold text-ink pt-1">Camera Privacy</h3>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Video processing runs strictly on your device. Only workout counts and metadata
            are ever stored or synchronized.
          </p>
        </Card>

        <Card padding="lg" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-raised border border-line text-ink-secondary">
              <HardDrive className="h-4.5 w-4.5" />
            </span>
            <Badge tone={!online ? 'warn' : pendingCount > 0 ? 'warn' : 'ok'}>
              {!online ? 'Offline' : pendingCount > 0 ? `${pendingCount} pending` : 'Synced'}
            </Badge>
          </div>
          <h3 className="text-sm font-semibold text-ink pt-1">Offline Sync Queue</h3>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Workouts are saved immediately in IndexedDB and auto-sync to MongoDB when online.
          </p>
          {pendingCount > 0 && online ? (
            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              disabled={syncing}
              onClick={() => void triggerSync()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing…' : 'Sync now'}
            </Button>
          ) : null}
        </Card>
      </div>

      <Card padding="lg" className="flex items-start gap-3">
        <Lock className="h-4.5 w-4.5 text-ink-muted shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-ink">Competition Modules (Post-MVP)</h3>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Friends, 1v1 battles, global leaderboards, campus challenges, and badges are
            intentionally deferred until the core MVP is complete.
          </p>
        </div>
      </Card>
    </div>
  );
}
