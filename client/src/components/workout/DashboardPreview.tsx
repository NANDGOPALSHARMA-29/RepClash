import { Activity, Flame, Gauge, Timer } from 'lucide-react';
import { WeeklyActivityChart } from './WeeklyActivityChart';
const week = [24, 36, 0, 32, 48, 40, 60].map((reps, i) => ({
  reps,
  label: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
  date: '2026-12-' + (14 + i),
  sessions: reps ? 1 : 0,
}));
const metrics = [
  [Activity, 'Total reps', '240'],
  [Flame, 'Daily streak', '4 days'],
  [Timer, 'Duration', '12:00'],
  [Gauge, 'Avg pace', '20/min'],
] as const;
export function DashboardPreview() {
  return (
    <figure className="dashboard-demo">
      <figcaption className="flex justify-between gap-3 items-center">
        <strong>Weekly overview</strong>
        <span>Preview · Sample data</span>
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
      <WeeklyActivityChart data={week} />
    </figure>
  );
}
