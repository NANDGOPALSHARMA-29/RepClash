import { INDIA_ZONE } from '../lib/indiaTime';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Shield, RefreshCw, ArrowUp, ArrowDown, ChevronRight, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { useIndiaDay } from '../hooks/useIndiaDay';
import { Card } from '../components/ui/Card';
import { ShareAction } from '../components/ui/ShareAction';
import { SeasonClock } from '../components/ui/SeasonClock';
import { FindPlayers } from './Players';
type Tier = { index: number; name: string; description: string; color: string };
export type Board = {
  start: string;
  end: string;
  players: number;
  tier: number;
  myTier: number;
  tiers: Tier[];
  rules: {
    active: number;
    mission: number;
    win: number;
    promotion: number;
    demotion: number;
    minDays: number;
    minPlayers: number;
  };
  previous?: { tier: number; nextTier: number; points: number; rank: number; start: string } | null;
  leaders: {
    id: string;
    rank: number;
    name: string;
    points: number;
    self: boolean;
    movement: number;
    days: number;
    missions: number;
    wins: number;
  }[];
};
function seasonDate(date: string) {
  return new Date(date).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    timeZone: INDIA_ZONE,
  });
}
function Standings({ board, select }: { board: Board; select: (tier: number) => void }) {
  const { tiers, tier, myTier, players, rules, leaders, previous } = board;
  const league = tiers[tier]!;
  const me = leaders.find((r) => r.self);
  const own = tier === myTier;
  const max = rules.active + rules.mission * 3 + rules.win;
  return (
    <>
      <Card
        highlight
        className="relative overflow-hidden isolate"
        style={{
          background:
            'linear-gradient(110deg,' + league.color + '22,transparent 72%),var(--color-surface)',
          borderColor: league.color + '55',
        }}
      >
        <Shield
          className="absolute -right-5 -bottom-9 size-48 opacity-10 -z-10"
          style={{ color: league.color }}
          strokeWidth={1.5}
        />
        <div className="flex gap-3 items-center">
          <Shield size={40} style={{ color: league.color }} fill={league.color + '22'} />
          <div>
            <p className="uppercase tracking-widest text-[10px] font-semibold text-ink-secondary">
              {own ? 'Your league' : 'Viewing league'} · {players}{' '}
              {players === 1 ? 'player' : 'players'}
            </p>
            <h2 className="sport text-4xl" style={{ color: league.color }}>
              {league.name}
            </h2>
          </div>
        </div>
        {me ? (
          <>
            <div className="flex items-center gap-3 mt-4 flex-wrap">
              <b className="sport text-4xl">
                #{me.rank} · {me.points} LP
              </b>
              <span
                className="text-sm font-bold"
                style={{
                  color: me.movement < 0 ? 'var(--color-status-warn)' : 'var(--color-lime)',
                }}
              >
                {me.movement > 0
                  ? 'Promotion zone'
                  : me.movement < 0
                    ? 'Demotion zone'
                    : 'Holding position'}
              </span>
            </div>
            <p className="text-sm text-ink-secondary mt-2">
              {me.days} active {me.days === 1 ? 'day' : 'days'} · {me.missions}{' '}
              {me.missions === 1 ? 'mission' : 'missions'} · {me.wins} daily{' '}
              {me.wins === 1 ? 'win' : 'wins'}
            </p>
          </>
        ) : own ? (
          <p className="mt-4 text-sm">
            Sync a camera workout with reps to enter this week’s rankings.
          </p>
        ) : (
          <button className="text-lime text-sm font-bold py-2 mt-2" onClick={() => select(myTier)}>
            Back to {tiers[myTier]?.name} →
          </button>
        )}
        <p className="text-xs text-ink-secondary mt-4">
          <SeasonClock end={board.end} /> · Ends {seasonDate(board.end)} at 00:00 IST
        </p>
      </Card>
      {previous && (
        <Link
          to="/profile#achievements"
          className="flex gap-3 items-center rounded-xl border border-line bg-surface px-4 py-3"
        >
          <Trophy className="text-gold shrink-0" size={22} />
          <div className="grow">
            <p className="font-bold text-sm">
              Last finish · #{previous.rank} in {tiers[previous.tier]?.name}
            </p>
            <p className="text-xs text-ink-secondary">
              {seasonDate(previous.start)} · {previous.points} LP ·{' '}
              {previous.nextTier > previous.tier
                ? 'Promoted'
                : previous.nextTier < previous.tier
                  ? 'Demoted'
                  : 'Held tier'}{' '}
              · View rewards
            </p>
          </div>
          <ChevronRight size={16} />
        </Link>
      )}
      <div className="grid xl:grid-cols-[1fr_320px] gap-5 items-start">
        <Card padding="none" className="min-w-0 overflow-hidden">
          <div className="flex justify-between items-center p-4 border-b border-line">
            <h2 className="font-semibold">{league.name} standings</h2>
            <span className="text-xs text-ink-secondary">Top 50{own ? ' + you' : ''}</span>
          </div>
          {players === 0 ? (
            <p className="text-center text-ink-secondary py-10 text-sm">
              No ranked workouts in {league.name} yet.
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {leaders.map((r) => (
                <li
                  key={r.id}
                  className={
                    'group relative flex items-center px-3 sm:px-4 py-3 gap-2 sm:gap-3 tabular-nums hover:bg-white/5 focus-within:ring-2 focus-within:ring-inset focus-within:ring-lime ' +
                    (r.self ? 'bg-lime-dim text-lime' : 'text-rival')
                  }
                >
                  <b
                    className={
                      'min-w-7 ' + (['text-gold', 'text-silver', 'text-bronze'][r.rank - 1] ?? '')
                    }
                  >
                    #{r.rank}
                  </b>
                  <Link
                    className="min-w-0 grow group-hover:text-lime focus-visible:text-lime after:absolute after:inset-0"
                    aria-label={r.self ? 'View your profile' : 'View profile for ' + r.name}
                    to={r.self ? '/profile' : '/players/' + r.id}
                  >
                    <p className="font-semibold truncate" title={r.name}>
                      {r.name}
                      {r.self ? ' · You' : ''}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      {r.days}d · {r.missions} missions · {r.wins} wins
                    </p>
                  </Link>
                  {r.movement > 0 ? (
                    <ArrowUp aria-label="Promotion zone" size={16} className="text-lime shrink-0" />
                  ) : r.movement < 0 ? (
                    <ArrowDown
                      aria-label="Demotion zone"
                      size={16}
                      className="text-status-warn shrink-0"
                    />
                  ) : null}
                  <b className="text-sm whitespace-nowrap">{r.points} LP</b>
                  <ChevronRight
                    aria-hidden="true"
                    size={16}
                    className="shrink-0 text-ink-secondary group-hover:text-lime"
                  />
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card padding="sm">
          <div className="flex justify-between items-center mb-3">
            <h2 className="sport text-2xl">Rep leagues</h2>
            <span className="text-xs text-lime">Weekly season</span>
          </div>
          <div className="divide-y divide-line">
            {tiers.map((t) => (
              <button
                key={t.index}
                onClick={() => select(t.index)}
                aria-pressed={tier === t.index}
                className="flex gap-3 w-full items-center text-left p-2 rounded-xl hover:bg-white/5 aria-pressed:bg-white/5"
              >
                <span
                  style={{ color: t.color, background: t.color + '15' }}
                  className="size-10 grid place-items-center rounded-xl"
                >
                  <Shield size={22} />
                </span>
                <span className="grow">
                  <b className="block text-sm uppercase">
                    {t.name} {t.index === myTier && <small className="text-lime ml-1">You</small>}
                  </b>
                  <span className="text-xs text-ink-secondary">{t.description}</span>
                </span>
                <ChevronRight size={16} style={{ color: t.color }} />
              </button>
            ))}
          </div>
        </Card>
      </div>
      <details className="text-sm bg-surface border border-line rounded-2xl p-4">
        <summary className="font-semibold cursor-pointer">
          How to earn league points · {max} LP/day
        </summary>
        <div className="space-y-3 mt-4 text-ink-secondary leading-relaxed">
          <p>
            Earn {rules.active} LP per active day and {rules.mission} LP for each daily goal on Home
            completed with qualifying workouts. Beat your personal best in a full Ghost race for
            another {rules.win} LP once per day.
          </p>
          <p>
            Only timed camera workouts synced before Monday 00:00 IST qualify. The server checks
            timing and race targets. Your account name appears on the board.
          </p>
          <p>
            Top {rules.promotion}% with at least {rules.minDays} active days move up in leagues of
            two or more. Bottom {rules.demotion}% may move down with {rules.minPlayers}+ players.
            Cutoffs round up. Equal points share a rank. Inactive players keep their tier.
          </p>
          <p>
            Finish a ranked week to unlock that league’s Finisher badge, frame and title in Profile.
            Rewards stay unlocked.
          </p>
        </div>
      </details>
      <Link className="action" to="/workout">
        Start Workout
      </Link>
    </>
  );
}
export function LeaderboardPage() {
  const day = useIndiaDay();
  const [board, setBoard] = useState<Board>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [tier, setTier] = useState<number>();
  useEffect(() => {
    let version = 0;
    const load = () => {
      const current = ++version;
      api
        .get<Board>('/workouts/leaderboard', { params: { tier }, timeout: 15000 })
        .then(({ data }) => {
          if (current === version) {
            setBoard(data);
            setError(false);
          }
        })
        .catch(() => {
          if (current === version) {
            setBoard(undefined);
            setError(true);
          }
        });
    };
    load();
    window.addEventListener('workouts-synced', load);
    window.addEventListener('online', load);
    return () => {
      version++;
      window.removeEventListener('online', load);
      window.removeEventListener('workouts-synced', load);
    };
  }, [day, revision, tier]);
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center gap-2">
        <h1 className="sport text-3xl sm:text-5xl">Weekly leaderboard</h1>
        <button
          className="p-3 text-lime"
          aria-label="Refresh rankings"
          onClick={() => {
            setError(false);
            setBoard(undefined);
            setRevision((r) => r + 1);
          }}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <div className="flex flex-wrap justify-between items-center gap-2">
        <FindPlayers />
        <ShareAction
          label="Invite rival"
          text="Join me in this week’s REP-CLASH leagues."
          path="/leaderboard"
        />
      </div>
      {error ? (
        <p role="alert">Rankings unavailable. Refresh to try again.</p>
      ) : !board ? (
        <p role="status">Loading rankings…</p>
      ) : (
        <Standings
          board={board}
          select={(index) => {
            if (index !== board.tier) {
              setTier(index);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }
          }}
        />
      )}
    </div>
  );
}
