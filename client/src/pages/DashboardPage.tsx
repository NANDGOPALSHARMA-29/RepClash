import { INDIA_ZONE } from '../lib/indiaTime';
import { PlayerAvatar, PlayerTitle } from '../components/workout/Collection';
import { PlayerPanel, MissionList } from '../components/workout/Player';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Users } from 'lucide-react';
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
            {new Date().toLocaleDateString('en-IN', { timeZone: INDIA_ZONE, dateStyle: 'full' })}
          </p>
          <PlayerTitle stats={stats} />{' '}
          <h1 className="sport text-4xl sm:text-5xl">Ready to crush your goals?</h1>
        </div>
        <Link to="/profile" aria-label="Profile" className="shrink-0">
          <PlayerAvatar showBadge={false} stats={stats} name={user?.name} />
        </Link>
      </header>
      <Card padding="none" className="relative isolate overflow-hidden p-4 sm:p-7">
        <img
          src={athlete}
          alt=""
          className="absolute -z-10 right-0 top-0 w-full md:w-3/5 h-full object-cover opacity-55 md:opacity-90 mask-l-from-20%"
        />
        <h2 className="text-xl font-semibold mb-14 sm:mb-4 drop-shadow-lg">
          {stats.best ? 'Personal best · ' + stats.best + ' reps' : 'Ready for your next session?'}
        </h2>
        <div className="workout-actions">
          <Link to="/workout" className="action">
            <Camera size={20} />
            Start Workout
          </Link>
          <Link className="action secondary" to="/clash">
            Ghost challenge
          </Link>
        </div>
      </Card>
      <Link to="/activity" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-lime">
        <span className="rounded-xl bg-lime/10 p-3 text-lime"><Users size={21} /></span>
        <span className="flex-1">
          <strong className="block">Activity feed</strong>
          <span className="text-sm text-ink-secondary">Celebrate records, badges and boss wins</span>
        </span>
        <ArrowRight className="text-lime" size={19} />
      </Link>
      <LoadStatus data={data} />
      {!loading && (!error || sessions.length > 0) && (
        <>
          <PlayerPanel stats={stats} />
          <MissionList stats={stats} />
          <Metrics data={data} />
          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="flex flex-col justify-between gap-6">
              <div>
                <h2 className="font-semibold">Weekly activity</h2>
                <p className="text-sm text-ink-muted mt-1">Daily reps · IST</p>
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
