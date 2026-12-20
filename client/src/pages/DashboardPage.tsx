import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Camera,
  Flame,
  Layers,
  Loader2,
  Trophy,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatTile } from '../components/ui/StatTile';
import { SessionRow } from '../components/workout/SessionRow';
import { WeeklyActivityChart } from '../components/workout/WeeklyActivityChart';
import { useAuth } from '../context/AuthContext';
import { listLocalWorkouts } from '../db/indexedDB';
import { api } from '../lib/api';
import type { DailyActivity, WorkoutSession } from '../types/workout';

const DAILY_GOAL = 100;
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
    d.setDate(d.getDate() - (6 - i));
    return {
      date: d.toISOString().slice(0, 10),
      label: WEEK_LABELS[d.getDay()] ?? '',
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
    cursor.setDate(cursor.getDate() - 1);
  }
  while ((dailyMap.get(cursor.toISOString().slice(0, 10))?.reps ?? 0) > 0) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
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

export function DashboardPage() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StatsResponse>({
    todayReps: 0,
    todaySessions: 0,
    lifetimeReps: 0,
    lifetimeSessions: 0,
    currentStreak: 0,
    weeklyActivity: buildEmptyWeekly(),
  });
  const [recentSessions, setRecentSessions] = useState<WorkoutSession[]>([]);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [statsRes, workoutsRes] = await Promise.all([
          api.get<StatsResponse>('/workouts/stats'),
          api.get<{ workouts: Omit<WorkoutSession, 'syncStatus'>[] }>('/workouts'),
        ]);

        if (!active) return;

        const remote: WorkoutSession[] = workoutsRes.data.workouts.map((w) => ({
          ...w,
          syncStatus: 'synced',
        }));

        // Include only this user's locally saved pending workouts not yet synced.
        const local = await listLocalWorkouts(userId).catch(() => []);
        const remoteIds = new Set(remote.map((w) => w.clientSessionId));
        const pendingLocal = local.filter((w) => !remoteIds.has(w.clientSessionId));
        const merged = [...pendingLocal, ...remote].sort((a, b) =>
          b.completedAt.localeCompare(a.completedAt),
        );

        setStats(pendingLocal.length > 0 ? computeStatsFromSessions(merged) : statsRes.data);
        setRecentSessions(merged.slice(0, 4));
      } catch {
        if (!active) return;
        const local = await listLocalWorkouts(userId).catch(() => []);
        setStats(computeStatsFromSessions(local));
        setRecentSessions(local.slice(0, 4));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [userId]);

  const goalPct = Math.min(100, Math.round((stats.todayReps / DAILY_GOAL) * 100));
  const remaining = Math.max(0, DAILY_GOAL - stats.todayReps);
  const weeklyTotal = stats.weeklyActivity.reduce((sum, d) => sum + d.reps, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none text-ink">
            Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Live push-up stats synced with your account.
          </p>
        </div>

        <Link to="/workout" className="hidden sm:inline-flex">
          <Button size="md">
            <Camera className="h-4 w-4" />
            Start Workout
          </Button>
        </Link>
      </div>

      {/* Prominent Start Workout CTA */}
      <Card
        highlight
        padding="lg"
        className="relative overflow-hidden bg-gradient-to-br from-surface via-surface to-lime/[0.06]"
      >
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-lg">
            <span className="text-xs font-semibold uppercase tracking-widest text-lime">
              Daily Target · {goalPct}% Complete
            </span>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none tracking-tight text-ink tabular-nums">
                {stats.todayReps}
              </span>
              <span className="font-display text-2xl sm:text-3xl font-semibold text-ink-muted tabular-nums">
                / {DAILY_GOAL} reps
              </span>
            </div>

            <div className="h-2 w-full max-w-xs rounded-full bg-surface-raised overflow-hidden">
              <div
                className="h-full rounded-full bg-lime transition-all duration-500"
                style={{ width: `${goalPct}%` }}
                role="progressbar"
                aria-valuenow={stats.todayReps}
                aria-valuemin={0}
                aria-valuemax={DAILY_GOAL}
              />
            </div>

            <p className="text-sm text-ink-secondary">
              {remaining > 0
                ? `${remaining} push-ups left to lock in today’s target.`
                : 'Daily target cleared. Keep pushing!'}
            </p>
          </div>

          <Link to="/workout" className="shrink-0 w-full md:w-auto">
            <Button size="lg" fullWidth className="md:w-auto">
              <Camera className="h-5 w-5" />
              Start Workout
              <ArrowRight className="h-4.5 w-4.5" />
            </Button>
          </Link>
        </div>
      </Card>

      {/* Core Metrics Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Workout stats">
        <StatTile
          label="Today"
          value={stats.todayReps}
          sublabel="Total push-ups"
          icon={Activity}
          accent
        />
        <StatTile
          label="Sessions"
          value={stats.todaySessions}
          sublabel="Completed today"
          icon={Layers}
        />
        <StatTile
          label="Lifetime"
          value={stats.lifetimeReps.toLocaleString()}
          sublabel="All-time push-ups"
          icon={Trophy}
        />
        <StatTile
          label="Streak"
          value={`${stats.currentStreak}d`}
          sublabel="Consecutive days"
          icon={Flame}
        />
      </section>

      {/* Weekly Activity + Recent Workouts */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card padding="lg" className="lg:col-span-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="text-base font-semibold text-ink">Weekly Activity</h2>
              <p className="text-xs text-ink-muted">Last 7 days push-up volume</p>
            </div>
            <Badge tone="neutral">{weeklyTotal} reps</Badge>
          </div>

          <WeeklyActivityChart data={stats.weeklyActivity} dailyGoal={DAILY_GOAL} />
        </Card>

        <Card padding="none" className="lg:col-span-2 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-line">
            <h2 className="text-base font-semibold text-ink">Recent Activity</h2>
            <Link
              to="/history"
              className="text-xs font-medium text-lime hover:underline inline-flex items-center gap-1"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin text-lime" />
              Loading…
            </div>
          ) : recentSessions.length > 0 ? (
            <div className="divide-y divide-line">
              {recentSessions.map((session) => (
                <SessionRow key={session.clientSessionId} session={session} />
              ))}
            </div>
          ) : (
            <div className="py-12 px-4 text-center text-sm text-ink-muted">
              No workouts yet. Start your first session!
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
