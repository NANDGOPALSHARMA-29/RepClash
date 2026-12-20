import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Layers, Loader2, Trophy, X } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { StatTile } from '../components/ui/StatTile';
import { SessionRow } from '../components/workout/SessionRow';
import { useAuth } from '../context/AuthContext';
import { deleteLocalWorkout, listLocalWorkouts } from '../db/indexedDB';
import { api } from '../lib/api';
import { formatDayKey } from '../lib/format';
import type { WorkoutSession } from '../types/workout';

type RangeFilter = 'all' | 'today' | '7d';

const FILTERS: { id: RangeFilter; label: string }[] = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
];

function formatGroupDate(dayKey: string): string {
  const todayKey = new Date().toISOString().slice(0, 10);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = yesterday.toISOString().slice(0, 10);

  if (dayKey === todayKey) return 'Today';
  if (dayKey === yesterdayKey) return 'Yesterday';

  const date = new Date(`${dayKey}T00:00:00`);
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export function HistoryPage() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const [range, setRange] = useState<RangeFilter>('all');
  const [selectedDate, setSelectedDate] = useState('');
  const [referenceTime] = useState(() => Date.now());
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { data } = await api.get<{ workouts: Omit<WorkoutSession, 'syncStatus'>[] }>(
          '/workouts',
        );
        if (!active) return;

        const remote: WorkoutSession[] = data.workouts.map((w) => ({
          ...w,
          syncStatus: 'synced',
        }));

        const local = await listLocalWorkouts(userId).catch(() => []);
        const remoteIds = new Set(remote.map((w) => w.clientSessionId));
        const pendingLocal = local.filter((w) => !remoteIds.has(w.clientSessionId));
        const merged = [...pendingLocal, ...remote].sort((a, b) =>
          b.completedAt.localeCompare(a.completedAt),
        );

        setSessions(merged);
      } catch {
        if (!active) return;
        const local = await listLocalWorkouts(userId).catch(() => []);
        setSessions(local);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [userId]);

  async function handleDelete(session: WorkoutSession) {
    if (session.syncStatus === 'synced') {
      try {
        await api.delete(`/workouts/${session.id}`);
      } catch {
        return;
      }
    }
    await deleteLocalWorkout(session.clientSessionId).catch(() => {});
    setSessions((prev) => prev.filter((s) => s.clientSessionId !== session.clientSessionId));
  }

  const filteredSessions = useMemo(() => {
    const todayKey = new Date(referenceTime).toISOString().slice(0, 10);
    const sevenDaysAgo = referenceTime - 7 * 24 * 3600 * 1000;

    return sessions.filter((s) => {
      if (selectedDate) return formatDayKey(s.completedAt) === selectedDate;
      if (range === 'today') return formatDayKey(s.completedAt) === todayKey;
      if (range === '7d') return new Date(s.completedAt).getTime() >= sevenDaysAgo;
      return true;
    });
  }, [sessions, range, selectedDate, referenceTime]);

  const groupedByDay = useMemo(() => {
    const groups = new Map<string, { reps: number; items: WorkoutSession[] }>();
    for (const s of filteredSessions) {
      const key = formatDayKey(s.completedAt);
      const entry = groups.get(key) ?? { reps: 0, items: [] };
      entry.reps += s.reps;
      entry.items.push(s);
      groups.set(key, entry);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredSessions]);

  const filteredReps = filteredSessions.reduce((sum, s) => sum + s.reps, 0);
  const lifetimeReps = sessions.reduce((sum, s) => sum + s.reps, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none text-ink">
            History
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Completed workout sessions and daily totals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-surface border border-line p-1">
            {FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => {
                  setSelectedDate('');
                  setRange(filter.id);
                }}
                className={[
                  'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer',
                  !selectedDate && range === filter.id
                    ? 'bg-lime text-canvas font-semibold'
                    : 'text-ink-secondary hover:text-ink',
                ].join(' ')}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="relative flex items-center">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter by specific date"
              className="h-9 rounded-xl bg-surface border border-line px-3 text-xs text-ink focus:outline-none focus:border-lime"
            />
            {selectedDate ? (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                aria-label="Clear date filter"
                className="ml-1.5 flex h-8 w-8 items-center justify-center rounded-lg bg-surface-raised border border-line text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4" aria-label="History summary">
        <StatTile label="Filtered Reps" value={filteredReps} icon={CalendarDays} accent />
        <StatTile label="Sessions" value={filteredSessions.length} icon={Layers} />
        <StatTile label="Lifetime Total" value={lifetimeReps.toLocaleString()} icon={Trophy} />
      </section>

      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Workout Sessions</h2>
          <span className="text-xs text-ink-muted tabular-nums">
            {filteredSessions.length} shown
          </span>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin text-lime" />
            Loading workouts…
          </div>
        ) : groupedByDay.length > 0 ? (
          <div>
            {groupedByDay.map(([dayKey, group]) => (
              <div key={dayKey}>
                <div className="flex items-center justify-between bg-surface-raised/60 border-y border-line px-5 py-2 text-xs">
                  <span className="font-semibold text-ink-secondary uppercase tracking-wider">
                    {formatGroupDate(dayKey)}
                  </span>
                  <span className="font-medium text-lime tabular-nums">
                    {group.reps} reps · {group.items.length}{' '}
                    {group.items.length === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                <div className="divide-y divide-line">
                  {group.items.map((session) => (
                    <SessionRow
                      key={session.clientSessionId}
                      session={session}
                      onDelete={(s) => void handleDelete(s)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 px-4 text-center text-sm text-ink-muted">
            No workouts recorded for this date range yet.
          </div>
        )}
      </Card>
    </div>
  );
}
