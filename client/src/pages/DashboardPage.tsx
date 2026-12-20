import { Link } from 'react-router-dom';
import { ArrowRight, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkouts } from '../hooks/useWorkouts';
import { Metrics, EmptyWorkouts, LoadStatus } from '../components/workout/Progress';
import { Card } from '../components/ui/Card';
import { SessionRow } from '../components/workout/SessionRow';
import { WeeklyActivityChart } from '../components/workout/WeeklyActivityChart';
import athlete from '../assets/pushup.png';

export function DashboardPage() {
  const { user } = useAuth();
  const data = useWorkouts();
  const { stats, sessions, loading, error } = data;
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-ink-secondary mb-2">
            {new Date().toLocaleDateString(undefined, { dateStyle: 'full' })}
          </p>
          <h1 className="sport text-4xl sm:text-5xl">Ready to crush your goals?</h1>
        </div>
        <Link
          to="/profile"
          aria-label="Profile"
          className="size-12 shrink-0 grid place-items-center rounded-full bg-lime-dim text-lime text-xl font-bold uppercase"
        >
          {user?.name.slice(0, 1)}
        </Link>
      </header>
      <Card padding="lg" className="relative isolate overflow-hidden">
        <img
          src={athlete}
          alt=""
          className="absolute -z-10 right-0 top-0 w-full md:w-3/5 h-full object-cover opacity-55 md:opacity-90 mask-l-from-20%"
        />
        <h2 className="text-xl font-semibold mb-4 drop-shadow-lg">Ready for your next session?</h2>
        <Link to="/workout" className="action">
          <Camera size={20} />
          Start Workout
        </Link>
      </Card>
      <LoadStatus data={data} />
      {!loading && (!error || sessions.length > 0) && (
        <>
          <Metrics data={data} />
          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="flex flex-col justify-between gap-6">
              <div>
                <h2 className="font-semibold">Weekly activity</h2>
                <p className="text-sm text-ink-muted mt-1">Daily reps · UTC</p>
              </div>
              <WeeklyActivityChart data={stats.weeklyActivity} />
              <p className="text-sm text-ink-secondary">
                <strong className="text-lime">{stats.todayReps}</strong> reps today across{' '}
                {stats.todaySessions} sessions
              </p>
            </Card>
            <Card padding="none">
              <div className="flex justify-between items-center px-5 py-4 border-b border-line">
                <h2 className="font-semibold">Recent workouts</h2>
                <Link className="flex items-center gap-2 text-sm text-lime" to="/history">
                  View all <ArrowRight size={15} />
                </Link>
              </div>
              {sessions.length ? (
                sessions.slice(0, 4).map((s) => <SessionRow key={s.clientSessionId} session={s} />)
              ) : (
                <EmptyWorkouts />
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
