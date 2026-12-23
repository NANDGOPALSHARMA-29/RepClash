import { Activity, Flame, Gauge, Timer } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useWorkouts } from '../../hooks/useWorkouts';
import { formatDuration, formatRpm } from '../../lib/format';
import { LoadStatus } from './Progress';

const WeeklyActivityChart = lazy(async () => ({
  default: (await import('./WeeklyActivityChart')).WeeklyActivityChart,
}));

export function DashboardPreview() {
  const data = useWorkouts();
  if (data.loading || data.error) return <LoadStatus data={data} />;
  const { stats, sessions } = data;
  const timed = sessions.filter((s) => s.duration > 0);
  const duration = timed.reduce((total, s) => total + s.duration, 0);
  const metrics = [
    [Activity, 'Total reps', stats.lifetimeReps],
    [Flame, 'Daily streak', stats.currentStreak + 'd'],
    [Timer, 'Timed sets', formatDuration(duration)],
    [
      Gauge,
      'Reps/min',
      duration
        ? formatRpm(
            timed.reduce((total, s) => total + s.reps, 0),
            duration,
          )
        : '—',
    ],
  ] as const;
  return (
    <figure className="dashboard-demo">
      <figcaption className="flex justify-between gap-3 items-center">
        <strong>Weekly overview</strong>
        <span>Your activity</span>
      </figcaption>
      <dl>
        {metrics.map(([Icon, label, value]) => (
          <div key={label}>
            <dt>
              <Icon size={16} />
              {label}
            </dt>
            <dd className="sport">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm font-semibold mb-2">Daily push-ups</p>
      <Suspense fallback={<div className="h-44 bg-surface-raised motion-safe:animate-pulse" />}>
        <WeeklyActivityChart data={stats.weeklyActivity} />
      </Suspense>
    </figure>
  );
}
