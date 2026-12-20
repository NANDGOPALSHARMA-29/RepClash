import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { listLocalWorkouts } from '../db/indexedDB';
import type { DailyActivity, WorkoutSession } from '../types/workout';
const WEEK_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface StatsResponse {
  todayReps: number;
  todaySessions: number;
  lifetimeReps: number;
  lifetimeSessions: number;
  currentStreak: number;
  weeklyActivity: DailyActivity[];
}

function buildEmptyWeekly(): DailyActivity[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (6 - i));
    return {
      date: d.toISOString().slice(0, 10),
      label: WEEK_LABELS[d.getUTCDay()] ?? '',
      reps: 0,
      sessions: 0,
    };
  });
}

function computeStatsFromSessions(sessions: WorkoutSession[]): StatsResponse {
  const dailyMap = new Map<string, { reps: number; sessions: number }>();
  let lifetimeReps = 0;

  for (const s of sessions) {
    lifetimeReps += s.reps;
    const key = s.completedAt.slice(0, 10);
    const prev = dailyMap.get(key) ?? { reps: 0, sessions: 0 };
    dailyMap.set(key, { reps: prev.reps + s.reps, sessions: prev.sessions + 1 });
  }

  const todayKey = new Date().toISOString().slice(0, 10);
  const today = dailyMap.get(todayKey);

  let currentStreak = 0;
  const cursor = new Date();
  if ((dailyMap.get(cursor.toISOString().slice(0, 10))?.reps ?? 0) === 0) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while ((dailyMap.get(cursor.toISOString().slice(0, 10))?.reps ?? 0) > 0) {
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const weeklyActivity = buildEmptyWeekly().map((d) => {
    const entry = dailyMap.get(d.date);
    return entry ? { ...d, reps: entry.reps, sessions: entry.sessions } : d;
  });

  return {
    todayReps: today?.reps ?? 0,
    todaySessions: today?.sessions ?? 0,
    lifetimeReps,
    lifetimeSessions: sessions.length,
    currentStreak,
    weeklyActivity,
  };
}

export function useWorkouts() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState({
    sessions: [] as WorkoutSession[],
    stats: computeStatsFromSessions([]),
    error: '',
    loading: true,
  });
  const reload = () => setRevision((v) => v + 1);
  useEffect(() => {
    let active = true;
    async function load() {
      const local = await listLocalWorkouts(userId).catch(() => null);
      const cached = local ?? [];
      try {
        if (!navigator.onLine) throw new Error();
        const [list, totals] = await Promise.all([
          api.get<{ workouts: WorkoutSession[] }>('/workouts', { timeout: 10000 }),
          api.get<StatsResponse>('/workouts/stats', { timeout: 10000 }).catch(() => null),
        ]);
        const remote = list.data.workouts.map((w) => ({ ...w, syncStatus: 'synced' as const }));
        const ids = new Set(remote.map((w) => w.clientSessionId));
        const pending = cached.filter(
          (w) => w.syncStatus !== 'synced' && !ids.has(w.clientSessionId),
        );
        const sessions = [...pending, ...remote].sort((a, b) =>
          b.completedAt.localeCompare(a.completedAt),
        );
        const stats = totals?.data ?? computeStatsFromSessions(remote);
        if (pending.length) {
          const extra = computeStatsFromSessions(pending);
          stats.lifetimeSessions += extra.lifetimeSessions;
          stats.lifetimeReps += extra.lifetimeReps;
          stats.todaySessions += extra.todaySessions;
          stats.todayReps += extra.todayReps;
          stats.currentStreak = Math.max(
            stats.currentStreak,
            computeStatsFromSessions(sessions).currentStreak,
          );
          stats.weeklyActivity = stats.weeklyActivity.map((day) => {
            const add = extra.weeklyActivity.find((d) => d.date === day.date);
            return {
              ...day,
              reps: day.reps + (add?.reps ?? 0),
              sessions: day.sessions + (add?.sessions ?? 0),
            };
          });
        }
        if (active)
          setData({
            sessions,
            stats,
            loading: false,
            error: !local
              ? 'Local storage unavailable. Showing account data only.'
              : !totals
                ? 'Totals unavailable. Showing recent sessions only.'
                : '',
          });
      } catch {
        if (active)
          setData({
            sessions: cached,
            stats: computeStatsFromSessions(cached),
            loading: false,
            error: !local
              ? 'Could not load workouts.'
              : cached.length
                ? 'Showing only workouts saved on this device.'
                : 'No workouts available on this device. Reconnect to load history.',
          });
      }
    }
    void load();
    window.addEventListener('workouts-synced', reload);
    window.addEventListener('online', reload);
    return () => {
      active = false;
      window.removeEventListener('workouts-synced', reload);
      window.removeEventListener('online', reload);
    };
  }, [userId, revision]);
  return { ...data, reload };
}
