import { useRef, useState } from 'react';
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
import {
  Search,
  Pencil,
  X,
  Settings,
  HardDrive,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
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
  const sheet = useRef<HTMLDialogElement>(null);
  const recent = sessions.filter((s) => s.reps > 0).slice(0, 3);
  const upcoming = stats.badges
    .filter((b) => !b.owned && b.metric !== 'league')
    .map((b) => ({ ...b, progress: b.metric === 'streak' ? stats.currentStreak : b.value }))
    .sort((a, b) => b.progress / b.target - a.progress / a.target)
    .filter(
      (badge, index, all) =>
        !['century', 'century-club'].includes(badge.key) ||
        index === all.findIndex((item) => ['century', 'century-club'].includes(item.key)),
    )
    .slice(0, 3);
  return (
    <div className="space-y-4 pb-8 max-w-4xl mx-auto">
      <header className="flex items-center gap-1">
        <h1 className="sport text-4xl flex-1">You</h1>
        <Link
          aria-label="Find players"
          className="grid size-11 place-items-center rounded-xl hover:bg-surface-raised"
          to="/players"
        >
          <Search size={20} />
        </Link>
        <Link
          aria-label="Settings"
          className="grid size-11 place-items-center rounded-xl hover:bg-surface-raised"
          to="/settings"
        >
          <Settings size={20} />
        </Link>
      </header>
      <Card padding="sm" className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative size-16 shrink-0 [&_.rep-frame]:size-16! [&_.rep-medal]:left-[-6%]! [&_.rep-medal]:right-auto!">
            <PlayerAvatar stats={stats} name={user?.name} />
            <button
              type="button"
              aria-label="Edit profile appearance"
              aria-haspopup="dialog"
              className="absolute inset-0 rounded-full"
              onClick={() => sheet.current?.showModal()}
            >
              <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-lime text-on-lime border-2 border-surface">
                <Pencil size={12} strokeWidth={2.5} />
              </span>
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold wrap-anywhere">{user?.name}</h2>
            <div className="text-[13px] font-semibold text-lime">
              Level {stats.level}
              <PlayerTitle stats={stats} inline />
            </div>
            {user?.publicId && <PlayerProfile key={user.publicId} id={user.publicId} own />}
          </div>
        </div>
        <PlayerPanel stats={stats} />
      </Card>
      <dialog
        ref={sheet}
        aria-label="Profile appearance"
        className="mx-auto mt-auto mb-0 w-full max-w-md bg-surface text-ink border border-line rounded-b-none! backdrop:bg-black/70"
        onClick={(e) => {
          if (e.target === e.currentTarget) sheet.current?.close();
        }}
      >
        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Profile appearance</h2>
            <button
              className="grid size-11 place-items-center"
              aria-label="Close"
              onClick={() => sheet.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <Link
            className="action secondary w-full"
            to="/campaign"
            state={{ rewards: true }}
            onClick={() => sheet.current?.close()}
          >
            Change avatar
          </Link>
          <a
            className="action secondary w-full"
            href="#achievements"
            onClick={() => {
              sheet.current?.close();
              setExpanded(true);
            }}
          >
            Edit look
          </a>
        </div>
      </dialog>
      <LoadStatus data={data} />
      {!data.loading && (
        <>
          <Metrics data={data} />
          <div className="grid gap-4 xl:grid-cols-2">
            <Card padding="sm" className="space-y-2 min-w-0">
              <h2 className="section-title">Last 7 days</h2>
              <WeeklyActivityChart data={stats.weeklyActivity} compact />
              <p className="text-sm text-ink-secondary">
                {stats.weeklyActivity.reduce((n, d) => n + d.reps, 0)} reps in 7 days
              </p>
            </Card>
            <Card padding="none">
              <div className="flex justify-between items-center p-4 border-b border-line">
                <h2 className="section-title">Recent sets</h2>
                <Link className="text-lime text-sm font-semibold py-2" to="/history">
                  All history →
                </Link>
              </div>
              {recent.length ? (
                recent.map((s) => <SessionRow key={s.clientSessionId} session={s} compact />)
              ) : (
                <EmptyWorkouts />
              )}
            </Card>
          </div>
          {stats.combat && (
            <Card className="space-y-3">
              <h2 className="section-title">Live battles</h2>
              <p>
                {stats.combat.stats.total} battles · {stats.combat.stats.wins}W ·{' '}
                {stats.combat.stats.losses}L · {stats.combat.stats.draws}D
              </p>
              <p className="text-sm text-ink-secondary">
                {stats.combat.stats.winRate}% wins · {stats.combat.stats.streak} win streak · Best{' '}
                {stats.combat.stats.best} · {stats.combat.stats.reps} reps · {stats.combat.stats.xp}{' '}
                XP
              </p>
              {stats.combat.recent.map((b) => (
                <div key={b.id} className="border-t border-line pt-2 text-sm">
                  <div className="flex gap-2">
                    <strong className="text-lime">{b.result}</strong>
                    <span className="truncate flex-1">{b.opponent}</span>
                    <b>
                      {b.score} – {b.against}
                    </b>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {new Date(b.finished).toLocaleString()} · +{b.xp} XP
                    {b.reason === 'forfeit' ? ' · Forfeit' : ''}
                  </p>
                </div>
              ))}
              <Link className="action secondary w-full" to="/clash">
                Go to Arena
              </Link>
            </Card>
          )}
          {!!upcoming.length && (
            <Card padding="sm">
              <h2 className="section-title mb-1">Within reach</h2>
              <div className="divide-y divide-line">
                {upcoming.map((b) => (
                  <div
                    key={b.key}
                    className="flex items-center gap-3 py-3 last:pb-0 [&_.rep-medal]:size-10! [&_.rep-medal]:m-0! [&_.rep-medal]:shrink-0"
                  >
                    <Emblem item={b} />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm">{b.name}</strong>
                        <span className="text-xs text-ink-secondary whitespace-nowrap">
                          {b.progress} / {b.target}
                        </span>
                      </div>
                      <Bar value={b.progress} target={b.target} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
          <button
            className="action secondary w-full"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Hide achievements' : 'View all achievements'}
          </button>
          {expanded && <BadgeCollection stats={stats} equip={data.equip} />}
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
