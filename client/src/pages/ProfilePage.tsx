import { PlayerAvatar, PlayerTitle, BadgeCollection } from '../components/workout/Collection';
import { PlayerPanel } from '../components/workout/Player';
import { PlayerProfile } from './Players';
import { Link } from 'react-router-dom';
import { useOutletContext } from 'react-router-dom';
import { Metrics, LoadStatus } from '../components/workout/Progress';
import { useWorkouts } from '../hooks/useWorkouts';
import { useNavigate } from 'react-router-dom';
import { HardDrive, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import type { useOfflineSync } from '../hooks/useOfflineSync';

export function ProfilePage() {
  const { user, logout } = useAuth();
  const { online, syncing, pendingCount, triggerSync, label } =
    useOutletContext<ReturnType<typeof useOfflineSync>>();
  const data = useWorkouts();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="space-y-6 ">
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

      <Card padding="lg">
        <div className="flex items-center gap-4 min-w-0">
          <PlayerAvatar stats={data.stats} name={user?.name} />
          <div className="min-w-0">
            <PlayerTitle stats={data.stats} />
            <h2 className="text-lg font-semibold text-ink truncate">
              {user ? user.name : 'Athlete'}
            </h2>
            <p className="text-sm text-ink-muted truncate">{user ? user.email : 'Not signed in'}</p>
            <Link className="mt-2 inline-block text-sm font-semibold text-lime" to="/campaign" state={{ rewards: true }}>
              {data.stats.portrait ? 'Change avatar' : 'Campaign avatars'} →
            </Link>
          </div>
        </div>
      </Card>

      {user?.publicId && <PlayerProfile key={user.publicId} id={user.publicId} own />}
      <LoadStatus data={data} />
      {!data.loading && (
        <>
          <PlayerPanel stats={data.stats} />
          <Metrics data={data} />
          <BadgeCollection stats={data.stats} equip={data.equip} />
        </>
      )}
      <Link className="text-lime block" to="/history">
        Workout history →
      </Link>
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
            Video processing runs strictly on your device. Only workout counts and metadata are ever
            stored or synchronized.
          </p>
        </Card>

        <Card padding="lg" className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-raised border border-line text-ink-secondary">
              <HardDrive className="h-4.5 w-4.5" />
            </span>
            <Badge tone={!online ? 'warn' : pendingCount > 0 ? 'warn' : 'ok'}>{label}</Badge>
          </div>
          <h3 className="text-sm font-semibold text-ink pt-1">Offline Sync Queue</h3>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Saved workouts sync when you reconnect. Keep this app open until pending uploads finish.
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
      {user && (
        <section
          aria-labelledby="danger-zone"
          className="flex flex-col gap-4 rounded-2xl border border-status-danger/30 bg-status-danger/5 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 id="danger-zone" className="font-semibold text-status-danger">
              Danger zone
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">Sign out on this device.</p>
          </div>
          <Button variant="danger" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Log out
          </Button>
        </section>
      )}
    </div>
  );
}
