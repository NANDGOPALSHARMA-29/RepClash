import type { DailyActivity, DashboardStats, WorkoutSession } from '../types/workout';

// Phase 1 mock data — will be replaced by backend API + IndexedDB in Phases 7–9.
const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
const daysAgoAt = (days: number, hour: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
};

export const MOCK_SESSIONS: WorkoutSession[] = [
  {
    id: 'mock-1',
    clientSessionId: 'client-mock-1',
    reps: 42,
    duration: 95,
    startedAt: hoursAgo(2),
    completedAt: hoursAgo(1.97),
    syncStatus: 'synced',
  },
  {
    id: 'mock-2',
    clientSessionId: 'client-mock-2',
    reps: 28,
    duration: 64,
    startedAt: hoursAgo(6),
    completedAt: hoursAgo(5.98),
    syncStatus: 'pending',
  },
  {
    id: 'mock-3',
    clientSessionId: 'client-mock-3',
    reps: 55,
    duration: 128,
    startedAt: daysAgoAt(1, 18),
    completedAt: daysAgoAt(1, 18),
    syncStatus: 'synced',
  },
  {
    id: 'mock-4',
    clientSessionId: 'client-mock-4',
    reps: 36,
    duration: 82,
    startedAt: daysAgoAt(2, 7),
    completedAt: daysAgoAt(2, 7),
    syncStatus: 'synced',
  },
  {
    id: 'mock-5',
    clientSessionId: 'client-mock-5',
    reps: 50,
    duration: 112,
    startedAt: daysAgoAt(3, 19),
    completedAt: daysAgoAt(3, 19),
    syncStatus: 'synced',
  },
  {
    id: 'mock-6',
    clientSessionId: 'client-mock-6',
    reps: 30,
    duration: 68,
    startedAt: daysAgoAt(5, 8),
    completedAt: daysAgoAt(5, 8),
    syncStatus: 'synced',
  },
];

const WEEK_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SAMPLE_REPS = [45, 62, 0, 50, 36, 55, 70];

export const MOCK_WEEKLY_ACTIVITY: DailyActivity[] = Array.from({ length: 7 }, (_, i) => {
  const daysBack = 6 - i;
  const d = new Date(now);
  d.setDate(d.getDate() - daysBack);
  const reps = SAMPLE_REPS[i] ?? 0;
  return {
    date: d.toISOString().slice(0, 10),
    label: WEEK_LABELS[d.getDay()] ?? '',
    reps,
    sessions: reps > 0 ? (reps > 60 ? 2 : 1) : 0,
  };
});

export const MOCK_STATS: DashboardStats = {
  todayReps: 70,
  todaySessions: 2,
  lifetimeReps: 2480,
  currentStreak: 4,
  weeklyActivity: MOCK_WEEKLY_ACTIVITY,
  dailyGoal: 100,
};
