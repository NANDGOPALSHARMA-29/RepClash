import { useState } from 'react';
import { SessionRow } from '../components/workout/SessionRow';
import { WeeklyActivityChart } from '../components/workout/WeeklyActivityChart';
import {
  PlayerAvatar,
  Emblem,
  PlayerTitle,
  BadgeCollection,
} from '../components/workout/Collection';
import { PlayerPanel, Bar } from '../components/workout/Player';
import { PlayerProfile } from './Players';
import { Link, useLocation, useOutletContext, useNavigate } from 'react-router-dom';
import { Metrics, LoadStatus, EmptyWorkouts } from '../components/workout/Progress';
import { useWorkouts } from '../hooks/useWorkouts';
import { Settings, HardDrive, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import type { useOfflineSync } from '../hooks/useOfflineSync';

export function ProfilePage() {
  const { user } = useAuth();
  const data = useWorkouts();
  const { stats, sessions } = data;
  const { hash } = useLocation();
  const [expanded, setExpanded] = useState(hash === '#achievements');
  const upcoming = stats.badges
    .filter((b) => !b.owned && b.metric !== 'league')
    .map((b) => ({ ...b, progress: b.metric === 'streak' ? stats.currentStreak : b.value }))
    .sort((a, b) => b.progress / b.target - a.progress / a.target)
    .slice(0, 3);
  return (
    <div className="space-y-6">
      <header className="flex justify-between items-center">
        <h1 className="sport text-4xl">You</h1>
        <Link aria-label="Settings" className="rounded-xl border border-line p-3" to="/settings">
          <Settings size={20} />
        </Link>
      </header>
      <Card className="space-y-4">
        <div className="flex items-center gap-4">
          <PlayerAvatar stats={stats} name={user?.name} />
          <div className="min-w-0 flex-1">
            <PlayerTitle stats={stats} />
            <h2 className="text-xl font-bold break-words">{user?.name}</h2>
            <span className="text-lime text-sm font-bold">Level {stats.level}</span>
          </div>
        </div>
        <PlayerPanel stats={stats} expand={() => setExpanded(true)} />
        {user?.publicId && <PlayerProfile key={user.publicId} id={user.publicId} own />}
        <div className="grid grid-cols-2 gap-2">
          <Link className="action secondary small" to="/campaign" state={{ rewards: true }}>
            Change avatar
          </Link>
          <a
            className="action secondary small"
            href="#achievements"
            onClick={() => setExpanded(true)}
          >
            Edit look
          </a>
        </div>
      </Card>
      <LoadStatus data={data} />
      {!data.loading && (
        <>
          <Metrics data={data} />
          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="space-y-4">
              <h2 className="section-title">Last 7 days</h2>
              <WeeklyActivityChart data={stats.weeklyActivity} />
              <p className="text-sm text-ink-secondary">
                {stats.weeklyActivity.reduce((n, d) => n + d.reps, 0)} reps in 7 days ·{' '}
                {stats.lifetimeSessions} lifetime{' '}
                {stats.lifetimeSessions === 1 ? 'session' : 'sessions'}
              </p>
            </Card>
            <Card padding="none">
              <div className="flex justify-between items-center p-4 border-b border-line">
                <h2 className="section-title">Recent sets</h2>
                <Link className="text-lime text-sm font-semibold py-2" to="/history">
                  All history →
                </Link>
              </div>
              {sessions.length ? (
                sessions.slice(0, 3).map((s) => <SessionRow key={s.clientSessionId} session={s} />)
              ) : (
                <EmptyWorkouts />
              )}
            </Card>
          </div>
          {!!upcoming.length && (
            <section>
              <h2 className="section-title mb-3">Within reach</h2>
              <div className="grid gap-3 md:grid-cols-3">
                {upcoming.map((b) => (
                  <Card key={b.key} padding="sm">
                    <div className="flex items-center gap-3 mb-3">
                      <Emblem item={b} />
                      <div className="flex-1">
                        <strong>{b.name}</strong>
                        <p className="text-xs text-ink-secondary">{b.goal}</p>
                      </div>
                    </div>
                    <Bar value={b.progress} target={b.target} />
                    <p className="mt-2 text-xs text-ink-secondary">
                      {b.done ? 'Sync to unlock' : b.progress + ' / ' + b.target}
                    </p>
                  </Card>
                ))}
              </div>
            </section>
          )}
          <details open={expanded} onToggle={(e) => setExpanded(e.currentTarget.open)}>
            <summary className="cursor-pointer text-lime font-semibold py-4">
              {expanded ? 'Hide collection' : 'View all achievements'} ·{' '}
              {stats.achievements.owned.length} earned
            </summary>
            {expanded && <BadgeCollection stats={stats} equip={data.equip} />}
          </details>
        </>
      )}
    </div>
  );
}

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { online, syncing, pendingCount, triggerSync, label } =
    useOutletContext<ReturnType<typeof useOfflineSync>>();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="space-y-6 ">
      <Link to="/profile" className="text-sm text-lime">
        ← You
      </Link>
      <h1 className="sport text-4xl">Settings</h1>
      <Card>
        <h2 className="font-bold break-words">{user?.name}</h2>
        <p className="text-sm text-ink-secondary break-words">{user?.email}</p>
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
