import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  Tooltip,
  LabelList,
} from 'recharts';
import { useReducedMotion } from 'motion/react';
import type { DailyActivity } from '../../types/workout';

interface WeeklyActivityChartProps {
  data: DailyActivity[];
  compact?: boolean;
}

export function WeeklyActivityChart({ data, compact = false }: WeeklyActivityChartProps) {
  const reduced = useReducedMotion();
  const week = data.map((day, index) => ({
    ...day,
    fill: index === data.length - 1 ? 'var(--color-lime)' : '#719353',
  }));
  return (
    <figure className="min-w-0">
      <figcaption className="sr-only">
        {data.map((d) => d.label + ': ' + d.reps + ' push-ups').join(', ')}
      </figcaption>
      <div className={compact ? 'h-[140px] min-w-0' : 'h-44 min-w-0'}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={week}
            margin={{ top: 24, right: 0, left: 0, bottom: 0 }}
            barCategoryGap="18%"
          >
            <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="3 5" />
            <XAxis
              dataKey="label"
              interval={0}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: 'var(--color-ink-secondary)' }}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-lime-dim)' }}
              isAnimationActive={false}
              contentStyle={{
                background: 'var(--color-surface-raised)',
                border: '1px solid var(--color-line)',
                borderRadius: 12,
              }}
              itemStyle={{ color: 'var(--color-lime)' }}
            />
            <Bar
              dataKey="reps"
              name="Push-ups"
              radius={[6, 6, 2, 2]}
              maxBarSize={40}
              fill="var(--color-lime)"
              isAnimationActive={!reduced}
              animationDuration={360}
            >
              <LabelList dataKey="reps" position="top" fontSize={11} fill="var(--color-ink)" />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
