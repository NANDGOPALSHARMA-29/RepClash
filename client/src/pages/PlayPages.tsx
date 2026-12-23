import { Link, useSearchParams } from 'react-router-dom';
import { Ghost, Swords } from 'lucide-react';
import { ShareAction } from '../components/ui/ShareAction';
import { SessionRow } from '../components/workout/SessionRow';
import { LiveCombatCard } from '../components/workout/LiveCombatCard';
import { Card } from '../components/ui/Card';
import { LoadStatus } from '../components/workout/Progress';
import { useWorkouts } from '../hooks/useWorkouts';
import { formatDuration } from '../lib/format';
export function ClashPage() {
  const data = useWorkouts();
  const [params] = useSearchParams();
  const target = Number(params.get('target'));
  const { ghost, best, days } = data.stats;
  const wins = days.reduce((sum, d) => sum + (d.wins ?? 0), 0);
  const recent = data.sessions.filter((s) => s.ghostWin).slice(0, 3);
  return (
    <div className="space-y-6">
      <h1 className="sport text-5xl">Battles</h1>
      {Number.isInteger(target) && target > 0 && target < 100000 && (
        <Card className="space-y-3">
          <h2 className="section-title text-rival">Set to beat · {target} reps</h2>
          <p className="text-sm text-ink-secondary">
            Try for {target + 1} at your own pace in a solo set. Stop whenever you need to.
          </p>
          <Link className="action" to="/workout">
            Start solo set
          </Link>
        </Card>
      )}
      <LoadStatus data={data} />
      <LiveCombatCard combat={data.stats.combat} />
      {!data.loading && (
        <Card padding="lg" className="relative isolate overflow-hidden space-y-4">
          <Ghost
            className="absolute -right-4 top-4 size-32 text-rival/10 -z-10 -rotate-12"
            strokeWidth={1}
          />
          <div className="flex gap-2 items-center text-lime font-semibold">
            <Swords />
            Ghost challenge
          </div>
          <h2 className="sport text-4xl sm:text-5xl">
            {ghost ? 'Beat your best pace' : 'Set your first record'}
          </h2>
          <p className="text-ink-secondary">Personal best · {best} reps in one session</p>
          {ghost ? (
            <>
              <div className="battle-split flex items-center justify-evenly border-y border-line py-4 text-center">
                <div className="text-lime">
                  <p className="eyeline">Your target</p>
                  <b className="sport text-5xl">{ghost.reps + 1}</b>
                </div>
                <div>
                  <b className="sport text-xl">VS</b>
                  <p className="text-sm text-ink-secondary">{formatDuration(ghost.duration)}</p>
                </div>
                <div className="text-rival">
                  <p className="eyeline">Ghost</p>
                  <b className="sport text-5xl">{ghost.reps}</b>
                </div>
              </div>
              <p className="max-w-md text-sm leading-relaxed">
                Your ghost follows the average pace of your best timed session ({ghost.reps} reps).
                Finish ahead when time runs out. Pausing stops both clocks.
              </p>
              <Link className="action w-full" to="/workout" state={{ ghost }}>
                <Ghost size={20} />
                Race ghost
              </Link>
            </>
          ) : (
            <p>Save a timed workout with at least one rep to unlock your ghost.</p>
          )}
        </Card>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        <Link className="action secondary" to="/workout">
          Start solo workout
        </Link>
        <ShareAction
          label="Challenge a friend"
          path={best ? '/clash?target=' + best : '/clash'}
          text={
            best
              ? 'Can you beat my set of ' + best + ' push-ups on REP-CLASH?'
              : 'Join me for a push-up challenge on REP-CLASH.'
          }
        />
      </div>
      {!data.loading && (
        <Card padding="none">
          <div className="flex items-center justify-between p-4">
            <h2 className="section-title">Ghost victories</h2>
            <strong className="text-lime">
              {wins} {wins === 1 ? 'win' : 'wins'}
            </strong>
          </div>
          {recent.map((s) => (
            <SessionRow key={s.clientSessionId} session={s} />
          ))}
          {!recent.length && (
            <p className="p-4 pt-0 text-sm text-ink-secondary">No ghost wins in recent sets.</p>
          )}
          <Link className="block border-t border-line p-4 text-sm font-semibold" to="/history">
            Workout history →
          </Link>
        </Card>
      )}
    </div>
  );
}
