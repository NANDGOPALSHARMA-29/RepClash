import { Link } from 'react-router-dom';
import { Ghost, Swords, Camera } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { MissionList, PlayerPanel } from '../components/workout/Player';
import { LoadStatus } from '../components/workout/Progress';
import { useWorkouts } from '../hooks/useWorkouts';
import { formatDuration } from '../lib/format';
import { REP_XP } from '../lib/playerProgress';

export function MissionsPage() {
  const data = useWorkouts();
  return (
    <div className="space-y-5">
      <h1 className="sport text-5xl">Missions</h1>
      <p className="text-sm text-ink-secondary">
        Save your workouts to earn {REP_XP} XP per rep. A new set of missions arrives at midnight
        IST. Each pays once per day.
      </p>
      <LoadStatus data={data} />
      {!data.loading && (
        <>
          <MissionList stats={data.stats} />
          <PlayerPanel stats={data.stats} />
          <p className="text-sm text-ink-secondary">
            Level {data.stats.level + 1} unlocks at {data.stats.nextLevelXp.toLocaleString()} total
            XP. Save at least one rep a day to extend your streak.
          </p>
        </>
      )}
      <Link className="action" to="/workout">
        <Camera size={18} />
        Start Workout
      </Link>
    </div>
  );
}
export function ClashPage() {
  const data = useWorkouts();
  const { ghost, best } = data.stats;
  return (
    <div className="space-y-5">
      <h1 className="sport text-5xl">Clash</h1>
      <LoadStatus data={data} />
      {!data.loading && (
        <Card
          highlight
          padding="lg"
          className="relative isolate overflow-hidden space-y-5 bg-linear-to-bl from-lime/10 to-transparent"
        >
          <Ghost
            className="absolute -right-12 -bottom-12 size-72 sm:size-96 text-lime/10 -z-10 -rotate-12"
            strokeWidth={1}
          />
          <div className="flex gap-2 items-center text-lime font-semibold">
            <Swords />
            Ghost challenge
          </div>
          <h2 className="sport text-5xl sm:text-7xl">
            {ghost ? 'Beat your best pace' : 'Set your first record'}
          </h2>
          <p className="text-ink-secondary">Personal best · {best} reps in one session</p>
          {ghost ? (
            <>
              <div className="sport text-4xl">
                {ghost.reps + 1} reps{' '}
                <span className="text-lime">in {formatDuration(ghost.duration)}</span>
              </div>
              <p className="max-w-md text-sm leading-relaxed">
                Your ghost follows the average pace of your best timed session ({ghost.reps} reps).
                Finish ahead when time runs out. Pausing stops both clocks.
              </p>
              <Link className="action" to="/workout" state={{ ghost }}>
                <Ghost size={20} />
                Race ghost
              </Link>
            </>
          ) : (
            <p>Save a timed workout with at least one rep to unlock your ghost.</p>
          )}
        </Card>
      )}
      <Link className="action secondary" to="/workout">
        Start solo workout
      </Link>
    </div>
  );
}
