import { StreakFlame } from './Streak';
import { Link } from 'react-router-dom';
import { Activity, Gauge, Layers } from 'lucide-react';
import { StatTile } from '../ui/StatTile';
import { formatRpm } from '../../lib/format';
import type { useWorkouts } from '../../hooks/useWorkouts';

type Data = ReturnType<typeof useWorkouts>;
export function Metrics({ data }: { data: Data }) {
  const { stats, sessions } = data;
  const timed = sessions.filter((s) => s.duration > 0);
  const duration = timed.reduce((a, s) => a + s.duration, 0);
  const reps = timed.reduce((a, s) => a + s.reps, 0);
  return (
    <section className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-label="Workout statistics">
      <StatTile
        label="Total reps"
        value={stats.lifetimeReps.toLocaleString()}
        sublabel={stats.lifetimeSessions + ' sessions'}
        icon={Activity}
        accent
      />
      <StatTile
        label="Daily streak"
        value={stats.currentStreak + 'd'}
        sublabel="Consecutive days"
        icon={StreakFlame}
      />
      <StatTile
        label="Total volume"
        value={stats.weeklyActivity.reduce((a, d) => a + d.reps, 0)}
        sublabel="Reps · last 7 days"
        icon={Layers}
      />
      <StatTile
        label="Avg pace"
        value={duration ? formatRpm(reps, duration) : '—'}
        sublabel={'Reps/min · ' + timed.length + ' timed sets'}
        icon={Gauge}
      />
    </section>
  );
}
export function LoadStatus({ data }: { data: Data }) {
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
