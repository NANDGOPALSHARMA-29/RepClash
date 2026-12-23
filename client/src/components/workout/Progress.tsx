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
              {value.toLocaleString()}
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
