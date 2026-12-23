import { StatNumber } from '../ui/StatNumber';
import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { formatRpm } from '../../lib/format';
import type { useWorkouts } from '../../hooks/useWorkouts';

type Data = ReturnType<typeof useWorkouts>;
export function Metrics({ data }: { data: Data }) {
  const { stats, sessions } = data;
  const timed = sessions.filter((s) => s.duration > 0);
  const duration = timed.reduce((a, s) => a + s.duration, 0);
  const reps = timed.reduce((a, s) => a + s.reps, 0);
  return (
    <section aria-label="Workout statistics">
      <dl className="grid grid-cols-3 divide-x divide-line text-center">
        {[
          [stats.lifetimeReps, 'Lifetime reps'],
          [stats.best, 'Best set'],
          [stats.longest + 'd', 'Longest streak'],
        ].map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-1">
            <dt className="text-xs text-ink-secondary">{label}</dt>
            <dd className="font-display text-4xl font-extrabold break-all">
              {typeof value === 'number' ? <StatNumber value={value} /> : value}
            </dd>
          </div>
        ))}
      </dl>
      {!!duration && (
        <p className="text-center mt-4 text-xs text-ink-secondary">
          Average pace · {formatRpm(reps, duration)} reps/min across {timed.length} timed{' '}
          {timed.length === 1 ? 'set' : 'sets'}
        </p>
      )}
    </section>
  );
}
// Only compare complete, synced snapshots for the same signed-in player.
// Reopening a screen or changing equipment never awards another celebration.
let previous: { user: string; best: number; level: number; badges: Set<string> } | undefined;
function useMilestones(data: Data) {
  const { user } = useAuth();
  useEffect(() => {
    if (!user || data.loading || data.error || data.sessions.some((s) => s.syncStatus !== 'synced'))
      return;
    const { best, level, achievements } = data.stats;
    const before = previous;
    previous = { user: user.id, best, level, badges: new Set(achievements.owned) };
    if (!before || before.user !== user.id) return;
    const earned = achievements.owned.find((key) => !before.badges.has(key));
    const message =
      level > before.level
        ? 'Level ' + level + ' reached!'
        : best > before.best
          ? 'New personal record · ' + best + ' reps'
          : earned
            ? 'Achievement unlocked · ' +
              (achievements.items.find((b) => b.key === earned)?.name ?? earned)
            : null;
    if (!message) return;
    toast.success(message);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const path = window.location.pathname;
    void import('canvas-confetti')
      .then(({ default: confetti }) => {
        if (location.pathname !== path || document.hidden) return;
        void confetti({
          particleCount: 35,
          spread: 62,
          origin: { y: 0.55 },
          ticks: 85,
          startVelocity: 26,
          disableForReducedMotion: true,
          colors: ['#C6FF3D', '#FFC247', '#F4F6F1'],
        });
      })
      .catch(() => {
        /* A missed optional effect must not interrupt the UI. */
      });
  }, [data, user]);
}

export function LoadStatus({ data }: { data: Data }) {
  useMilestones(data);
  if (data.loading)
    return (
      <div role="status" className="grid grid-cols-2 gap-4 animate-pulse">
        <span className="sr-only">Loading workouts…</span>
        {[1, 2, 3, 4].map((i) => (
          <div className="rounded-2xl h-32 bg-surface-raised" key={i} />
        ))}
      </div>
    );
  return data.error ? (
    <div role="alert" className="rounded-xl bg-surface p-4 text-sm text-status-warn">
      {data.error}{' '}
      <button className="underline p-2" onClick={data.reload}>
        Retry
      </button>
    </div>
  ) : null;
}
export function EmptyWorkouts() {
  return (
    <div className="py-10 px-4 text-center text-sm text-ink-secondary">
      No reps yet. Your first workout starts here.
      <Link className="block py-3 text-lime font-semibold" to="/workout">
        Start Your First Workout →
      </Link>
    </div>
  );
}
