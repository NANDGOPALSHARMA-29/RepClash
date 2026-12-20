import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Camera,
  Flame,
  Layers,
  Trophy,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatTile } from '../components/ui/StatTile';
import { SessionRow } from '../components/workout/SessionRow';
import { WeeklyActivityChart } from '../components/workout/WeeklyActivityChart';
import { MOCK_SESSIONS, MOCK_STATS } from '../data/mockData';

export function DashboardPage() {
  const goalPct = Math.min(100, Math.round((MOCK_STATS.todayReps / MOCK_STATS.dailyGoal) * 100));
  const recentSessions = MOCK_SESSIONS.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none text-ink">
              Dashboard
            </h1>
            <Badge tone="lime">Mock Data</Badge>
          </div>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Daily performance snapshot · live sync connects in Phase 7.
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
                {MOCK_STATS.todayReps}
              </span>
              <span className="font-display text-2xl sm:text-3xl font-semibold text-ink-muted tabular-nums">
                / {MOCK_STATS.dailyGoal} reps
              </span>
            </div>

            <div className="h-2 w-full max-w-xs rounded-full bg-surface-raised overflow-hidden">
              <div
                className="h-full rounded-full bg-lime transition-all duration-500"
                style={{ width: `${goalPct}%` }}
                role="progressbar"
                aria-valuenow={MOCK_STATS.todayReps}
                aria-valuemin={0}
                aria-valuemax={MOCK_STATS.dailyGoal}
              />
            </div>

            <p className="text-sm text-ink-secondary">
              {MOCK_STATS.dailyGoal - MOCK_STATS.todayReps > 0
                ? `${MOCK_STATS.dailyGoal - MOCK_STATS.todayReps} push-ups left to lock in today’s target.`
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
          value={MOCK_STATS.todayReps}
          sublabel="Total push-ups"
          icon={Activity}
          accent
        />
        <StatTile
          label="Sessions"
          value={MOCK_STATS.todaySessions}
          sublabel="Completed today"
          icon={Layers}
        />
        <StatTile
          label="Lifetime"
          value={MOCK_STATS.lifetimeReps.toLocaleString()}
          sublabel="All-time push-ups"
          icon={Trophy}
        />
        <StatTile
          label="Streak"
          value={`${MOCK_STATS.currentStreak}d`}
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
            <Badge tone="neutral">
              {MOCK_STATS.weeklyActivity.reduce((sum, d) => sum + d.reps, 0)} reps
            </Badge>
          </div>

          <WeeklyActivityChart data={MOCK_STATS.weeklyActivity} dailyGoal={MOCK_STATS.dailyGoal} />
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

          <div className="divide-y divide-line">
            {recentSessions.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
