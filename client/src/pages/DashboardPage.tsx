import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowRight, ChevronRight, Dumbbell, Flame, Ghost, Map, Trophy } from 'lucide-react';
import { PlayerAvatar, PlayerTitle } from '../components/workout/Collection';
import { StatNumber } from '../components/ui/StatNumber';
import { Bar, MissionList } from '../components/workout/Player';
import { LoadStatus } from '../components/workout/Progress';
import { LiveCombatCard } from '../components/workout/LiveCombatCard';
import { Card } from '../components/ui/Card';
import { AvatarFace } from '../components/ui/AvatarFace';
import { useAuth } from '../context/AuthContext';
import { useWorkouts } from '../hooks/useWorkouts';
import { useIndiaDay } from '../hooks/useIndiaDay';
import { api } from '../lib/api';
import type { Board } from './LeaderboardPage';
import type { Post } from './ActivityPage';
import type { Progress } from '../lib/campaign';
import { SeasonClock } from '../components/ui/SeasonClock';
import athlete from '../assets/pushup.png';

function usePreview<T>(url: string) {
  const day = useIndiaDay();
  const [result, setResult] = useState<{ day: string; data?: T }>();
  useEffect(() => {
    const controller = new AbortController();
    let version = 0;
    const load = () => {
      const current = ++version;
      return api
        .get<T>(url, { signal: controller.signal, timeout: 10000 })
        .then(({ data }) => {
          if (version === current && !controller.signal.aborted) setResult({ day, data });
        })
        .catch(() => {
          if (version === current && !controller.signal.aborted) setResult({ day });
        });
    };
    void load();
    window.addEventListener('workouts-synced', load);
    window.addEventListener('online', load);
    return () => {
      controller.abort();
      window.removeEventListener('online', load);
      window.removeEventListener('workouts-synced', load);
    };
  }, [day, url]);
  return result?.day === day ? result : undefined;
}

export function DashboardPage() {
  const { user } = useAuth();
  const data = useWorkouts();
  const { stats, loading } = data;
  const campaign = usePreview<Progress>('/campaign/progress')?.data;
  const league = usePreview<Board>('/workouts/leaderboard');
  const feed = usePreview<{ items: Post[] }>('/activity');
  const friends = feed?.data?.items.filter((p) => p.player.id !== user?.publicId).slice(0, 2);
  const board = league?.data;
  const me = board?.leaders.find((r) => r.self);
  const target = Math.max(
    0,
    ...stats.missions.filter((m) => m.metric === 'reps').map((m) => m.target),
  );
  const percent = target ? Math.min(100, (100 * stats.todayReps) / target) : 0;
  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <Link to="/profile" aria-label="You">
          <PlayerAvatar showBadge={false} stats={stats} name={user?.name} />
        </Link>
        <div className="min-w-0 flex-1">
          <PlayerTitle stats={stats} />
          <h1 className="truncate font-bold text-lg">{user?.name}</h1>
          {!loading && <span className="eyeline text-lime">Level {stats.level}</span>}
        </div>
        {!loading && (
          <Link
            to="/profile"
            className="flex items-center gap-1 rounded-lg bg-streak/10 p-2 font-bold text-sm text-streak"
          >
            <Flame size={18} />
            {stats.currentStreak ? stats.currentStreak + 'd streak' : 'Start streak'}
          </Link>
        )}
      </header>
      <LoadStatus data={data} />
      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr] items-start">
        <div className="space-y-6 min-w-0">
          <LiveCombatCard combat={stats.combat} />
          <Card className="relative isolate overflow-hidden">
            <img
              src={athlete}
              alt=""
              className="pointer-events-none absolute -z-10 right-0 top-0 object-cover w-3/5 h-full mask-l-from-0% opacity-80"
            />
            <p className="eyeline text-lime">{target ? "Today's goal" : "Today's push-ups"}</p>
            <div className="my-4 flex items-baseline gap-2 font-display font-extrabold leading-none">
              <span className="text-[4rem]">
                {loading ? '–' : <StatNumber value={stats.todayReps} />}
              </span>
              <span className="text-2xl text-ink-secondary">
                {target ? '/ ' + target : ''} REPS
              </span>
            </div>
            {!!target && (
              <div
                role="progressbar"
                aria-label="Daily reps"
                aria-valuenow={Math.min(target, stats.todayReps)}
                aria-valuemax={target}
              >
                <Bar segmented value={stats.todayReps} target={target} />
              </div>
            )}
            <Link to="/workout" className="action secondary w-full">
              <Dumbbell size={20} />
              {percent === 100 ? 'Goal reached · Start set' : 'Start set'}
            </Link>
          </Card>
          {!loading && <MissionList stats={stats} />}
        </div>
        <div className="space-y-6 min-w-0">
          <section>
            <h2 className="section-title mb-3">Waiting for you</h2>
            <Card padding="none" className="divide-y divide-line">
              <Link className="line-link" to="/campaign">
                <Map className="text-lime" />
                <span>
                  Campaign
                  <small>
                    {!campaign
                      ? 'Open journey'
                      : campaign.done === 250
                        ? 'Journey complete'
                        : 'Chapter ' +
                          campaign.world +
                          ' · Level ' +
                          campaign.level +
                          (campaign.restUntil ? ' · Recovery' : '')}
                  </small>
                </span>
                <ChevronRight />
              </Link>
              <Link className="line-link" to="/clash">
                <Ghost className="text-rival" />
                <span>
                  Beat your ghost
                  <small>
                    {stats.ghost
                      ? stats.ghost.reps + ' reps to beat'
                      : 'Record your first timed set'}
                  </small>
                </span>
                <ChevronRight />
              </Link>
            </Card>
          </section>
          <section>
            <Link to="/leaderboard" className="flex items-center justify-between mb-3">
              <h2 className="section-title">Weekly league</h2>
              <ArrowRight size={18} />
            </Link>
            <Card>
              {board ? (
                <>
                  <div className="flex gap-2 items-center">
                    <Trophy className="text-gold" size={19} />
                    <strong>{board.tiers[board.myTier]?.name}</strong>
                    <span className="ml-auto text-xs text-ink-secondary">
                      <SeasonClock end={board.end} />
                    </span>
                  </div>
                  <p className="mt-2 text-lime font-semibold">
                    {me
                      ? 'Your rank #' + me.rank + ' · ' + me.points + ' LP'
                      : 'Sync a camera set to enter'}
                  </p>
                  {board.leaders.slice(0, 3).map((r) => (
                    <Link
                      key={r.id}
                      className="flex items-center gap-3 border-t border-line mt-2 pt-2 text-sm"
                      to={r.self ? '/profile' : '/players/' + r.id}
                    >
                      <b className={r.self ? 'text-lime' : 'text-rival'}>#{r.rank}</b>
                      <span className="flex-1 truncate">{r.name}</span>
                      {r.points} LP
                    </Link>
                  ))}
                </>
              ) : league ? (
                'Rankings unavailable'
              ) : (
                'Loading league…'
              )}
            </Card>
          </section>
          <section>
            <div className="flex items-center justify-between">
              <h2 className="section-title">Following</h2>
              <Link to="/activity" className="py-3 text-sm font-semibold text-lime">
                View feed →
              </Link>
            </div>
            {friends?.length ? (
              friends.map((p) => (
                <Link to="/activity" key={p.id} className="line-link border-b border-line">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-raised">
                    <AvatarFace {...p.player} />
                  </span>
                  <span className="truncate">
                    {p.player.name}
                    <small>{p.title}</small>
                  </span>
                  <ChevronRight />
                </Link>
              ))
            ) : (
              <Link
                className="text-sm text-ink-secondary"
                to={feed?.data ? '/players' : '/activity'}
              >
                {!feed
                  ? 'Loading activity…'
                  : feed.data
                    ? 'Explore players →'
                    : 'Open feed to retry →'}
              </Link>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
