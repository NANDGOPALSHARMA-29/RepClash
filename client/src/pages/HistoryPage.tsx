import { useMemo, useState } from 'react';
import { CalendarDays, Layers, Trophy } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { StatTile } from '../components/ui/StatTile';
import { SessionRow } from '../components/workout/SessionRow';
import { MOCK_SESSIONS, MOCK_STATS } from '../data/mockData';
import { formatDayKey } from '../lib/format';

type RangeFilter = 'all' | 'today' | '7d';

const FILTERS: { id: RangeFilter; label: string }[] = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
];

export function HistoryPage() {
  const [range, setRange] = useState<RangeFilter>('all');
  const [referenceTime] = useState(() => Date.now());

  const filteredSessions = useMemo(() => {
    const todayKey = new Date(referenceTime).toISOString().slice(0, 10);
    const sevenDaysAgo = referenceTime - 7 * 24 * 3600 * 1000;

    return MOCK_SESSIONS.filter((s) => {
      if (range === 'today') return formatDayKey(s.completedAt) === todayKey;
      if (range === '7d') return new Date(s.completedAt).getTime() >= sevenDaysAgo;
      return true;
    });
  }, [range, referenceTime]);

  const filteredReps = filteredSessions.reduce((sum, s) => sum + s.reps, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none text-ink">
              History
            </h1>
            <Badge tone="lime">Mock Data</Badge>
          </div>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Review past sessions and daily totals · live API sync arrives in Phase 8.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-surface border border-line p-1 self-start sm:self-auto">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setRange(filter.id)}
              className={[
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer',
                range === filter.id
                  ? 'bg-lime text-canvas font-semibold'
                  : 'text-ink-secondary hover:text-ink',
              ].join(' ')}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4" aria-label="History summary">
        <StatTile label="Filtered Reps" value={filteredReps} icon={CalendarDays} accent />
        <StatTile label="Sessions" value={filteredSessions.length} icon={Layers} />
        <StatTile
          label="Lifetime Total"
          value={MOCK_STATS.lifetimeReps.toLocaleString()}
          icon={Trophy}
        />
      </section>

      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Workout Sessions</h2>
          <span className="text-xs text-ink-muted tabular-nums">
            {filteredSessions.length} shown
          </span>
        </div>

        {filteredSessions.length > 0 ? (
          <div className="divide-y divide-line">
            {filteredSessions.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))}
          </div>
        ) : (
          <div className="py-12 px-4 text-center text-sm text-ink-muted">
            No sessions found for this date range.
          </div>
        )}
      </Card>
    </div>
  );
}
