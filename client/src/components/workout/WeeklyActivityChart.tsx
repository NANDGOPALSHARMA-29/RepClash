import type { DailyActivity } from '../../types/workout';

interface WeeklyActivityChartProps {
  data: DailyActivity[];
  dailyGoal?: number;
}

export function WeeklyActivityChart({ data, dailyGoal = 100 }: WeeklyActivityChartProps) {
  const maxReps = Math.max(dailyGoal, ...data.map((d) => d.reps), 1);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-2 sm:gap-3 h-36 pt-4">
        {data.map((day, idx) => {
          const isToday = idx === data.length - 1;
          const heightPct = day.reps > 0 ? Math.max(8, Math.round((day.reps / maxReps) * 100)) : 4;

          return (
            <div
              key={day.date}
              className="flex-1 flex flex-col items-center justify-end gap-2 h-full min-w-0"
            >
              <span
                className={[
                  'text-[11px] font-medium tabular-nums',
                  isToday ? 'text-lime' : day.reps > 0 ? 'text-ink-secondary' : 'text-ink-muted',
                ].join(' ')}
              >
                {day.reps > 0 ? day.reps : '—'}
              </span>
              <div className="w-full max-w-10 flex-1 flex items-end rounded-lg bg-surface-raised/60 overflow-hidden">
                <div
                  className={[
                    'w-full rounded-lg transition-all duration-500',
                    day.reps === 0
                      ? 'bg-line'
                      : isToday
                        ? 'bg-lime shadow-[0_0_16px_-4px_rgba(200,255,0,0.65)]'
                        : 'bg-ink/80 hover:bg-lime/80',
                  ].join(' ')}
                  style={{ height: `${heightPct}%` }}
                  role="img"
                  aria-label={`${day.label}: ${day.reps} push-ups`}
                />
              </div>
              <span
                className={[
                  'text-[11px] uppercase tracking-wider font-medium',
                  isToday ? 'text-lime' : 'text-ink-muted',
                ].join(' ')}
              >
                {day.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
