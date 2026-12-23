import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ChevronRight,
  Layers,
  Search,
  Trophy,
  UserPlus,
  UserCheck,
  Users,
} from 'lucide-react';
import { StatTile } from '../components/ui/StatTile';
import { StreakFlame } from '../components/workout/Streak';
import { levelProgress, REP_XP } from '../lib/playerProgress';
import { api, getApiErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import {
  PlayerAvatar,
  PlayerTitle,
  Emblem,
  type DisplayBadge,
} from '../components/workout/Collection';
import type { Equipment } from '../lib/achievements';

import { AvatarFace } from '../components/ui/AvatarFace';

type Person = { id: string; name: string; portrait?: string };
type Social = { followers: number; following: number; isFollowing: boolean };
type PlayerStats = {
  lifetimeReps: number;
  lifetimeSessions: number;
  currentStreak: number;
  weeklyReps: number;
  best: number;
  missionXp: number;
  combatXp?: number;
};
type Profile = Person &
  Social & { equipment: Equipment; badges: DisplayBadge[]; stats: PlayerStats };
type Results = { players: Person[]; next: string | null };

export function FindPlayers() {
  return (
    <Link
      to="/players"
      className="flex items-center gap-2 px-4 py-3 rounded-xl bg-surface border border-line text-sm font-semibold hover:border-lime"
    >
      <Search size={17} className="text-lime" />
      Find players
      <ChevronRight className="ml-auto text-ink-secondary" size={16} />
    </Link>
  );
}

function PlayerStatsPanel({ stats }: { stats: PlayerStats }) {
  const xp = stats.lifetimeReps * REP_XP + stats.missionXp + (stats.combatXp ?? 0);
  const { level } = levelProgress(xp);
  return (
    <section aria-label="Player stats" className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="sport text-3xl">Player stats</h2>
        <span className="text-sm font-semibold text-lime">
          Level {level} · {xp.toLocaleString()} XP
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatTile
          label="Total reps"
          value={stats.lifetimeReps.toLocaleString()}
          sublabel={
            stats.lifetimeSessions.toLocaleString() +
            (stats.lifetimeSessions === 1 ? ' session' : ' sessions')
          }
          icon={Activity}
          accent
        />
        <StatTile
          label="Daily streak"
          value={stats.currentStreak + 'd'}
          sublabel="Consecutive days"
          icon={StreakFlame}
        />
        <StatTile
          label="Personal best"
          value={stats.best.toLocaleString()}
          sublabel="Reps in one session"
          icon={Trophy}
        />
        <StatTile
          label="Weekly reps"
          value={stats.weeklyReps.toLocaleString()}
          sublabel="Last 7 days"
          icon={Layers}
        />
      </div>
    </section>
  );
}

export function PublicProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  if (!id || id === user?.publicId) return <Navigate replace to="/profile" />;
  return <PlayerProfile key={id} id={id} />;
}

export function PlayerProfile({ id, own = false }: { id: string; own?: boolean }) {
  const [player, setPlayer] = useState<Profile>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const path = '/players/' + encodeURIComponent(id);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get<Profile>(path, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setPlayer(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(e));
      });
    return () => controller.abort();
  }, [path, retry]);
  async function toggle() {
    if (!player || busy) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.request<Social>({
        url: path + '/follow',
        method: player.isFollowing ? 'DELETE' : 'PUT',
      });
      setPlayer({ ...player, ...data });
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (!player)
    return error ? (
      <p role="alert" className="text-sm text-ink-secondary">
        {error}{' '}
        <button
          className="text-lime"
          onClick={() => {
            setError('');
            setRetry((r) => r + 1);
          }}
        >
          Retry
        </button>
      </p>
    ) : (
      <p role="status" className="text-sm text-ink-secondary">
        Loading connections…
      </p>
    );
  const look = {
    portrait: player.portrait,
    badges: player.badges.map((b) => ({ ...b, owned: true })),
    achievements: { equipment: player.equipment },
  };
  const counts = (
    <div className="grid grid-cols-2 divide-x divide-line">
      {(['followers', 'following'] as const).map((list) => (
        <Link key={list} className="text-center py-2 group" to={path + '/' + list}>
          <strong className="sport text-3xl group-hover:text-lime">{player[list]}</strong>
          <span className="block capitalize text-xs text-ink-secondary">{list}</span>
        </Link>
      ))}
    </div>
  );
  if (own)
    return (
      <div className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
        <Link className="py-1 hover:text-lime" to={path + '/followers'}>
          {player.followers} {player.followers === 1 ? 'follower' : 'followers'}
        </Link>
        <span aria-hidden>·</span>
        <Link className="py-1 hover:text-lime" to={path + '/following'}>
          {player.following} following
        </Link>
      </div>
    );
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="sport text-3xl sm:text-5xl">Player profile</h1>
        <FindPlayers />
      </div>
      <Card className="space-y-5">
        <div className="flex flex-wrap gap-5 items-center">
          <PlayerAvatar stats={look} name={player.name} />
          <div className="flex-1 min-w-28">
            <PlayerTitle stats={look} />
            <h2 className="font-bold text-xl break-words">{player.name}</h2>
          </div>
          <Button
            className="w-full sm:w-auto"
            variant={player.isFollowing ? 'secondary' : 'primary'}
            disabled={busy}
            onClick={toggle}
          >
            {player.isFollowing ? <UserCheck size={18} /> : <UserPlus size={18} />}
            {busy ? 'Updating…' : player.isFollowing ? 'Unfollow' : 'Follow'}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-status-warn text-sm">
            {error}
          </p>
        )}
        <div className="border-t border-line pt-3">{counts}</div>
      </Card>
      <PlayerStatsPanel stats={player.stats} />
      <h2 className="sport text-3xl">
        Earned badges <span className="text-lime">{player.badges.length}</span>
      </h2>
      {!player.badges.length && <p className="text-ink-secondary">No badges earned yet.</p>}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {player.badges.map((b) => (
          <article key={b.key} className="rep-card" data-owned="true" style={{ color: b.color }}>
            <span className="uppercase text-[10px] font-bold tracking-widest">{b.rarity}</span>
            <Emblem item={b} />
            <h3 className="font-bold text-ink leading-tight">{b.name}</h3>
            {b.key === player.equipment.badge && (
              <span className="text-xs font-semibold">Equipped</span>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

export function PlayersPage() {
  const { id, list } = useParams();
  const [params, setParams] = useSearchParams();
  const q = params.get('q')?.trim() || '';
  if (id && list !== 'followers' && list !== 'following') return <Navigate replace to="/players" />;
  const path = id ? '/players/' + encodeURIComponent(id) : '/players';
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="sport text-4xl">{list || 'Find players'}</h1>
      {id ? (
        <div className="flex items-center gap-4 text-sm">
          <Link to={path} className="text-lime">
            View profile
          </Link>
          <Link
            to={path + '/' + (list === 'followers' ? 'following' : 'followers')}
            className="ml-auto capitalize"
          >
            {list === 'followers' ? 'Following' : 'Followers'} →
          </Link>
        </div>
      ) : (
        <form
          key={q}
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setParams({ q: String(new FormData(event.currentTarget).get('q')).trim() });
          }}
        >
          <input
            className="grow min-w-0 rounded-xl bg-surface px-4 border border-line focus:border-lime"
            type="search"
            name="q"
            aria-label="Player name"
            placeholder="Player name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={q}
          />
          <Button type="submit">
            <Search size={17} />
            Search
          </Button>
        </form>
      )}
      {id || q.length >= 2 ? (
        <PlayerList key={path + list + q} path={list ? path + '/' + list : path} q={id ? '' : q} />
      ) : (
        <p className="text-ink-secondary text-sm">
          Enter the first two or more letters of a player’s name.
        </p>
      )}
    </div>
  );
}

function PlayerList({ path, q }: { path: string; q: string }) {
  const { user } = useAuth();
  const [players, setPlayers] = useState<Person[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get<Results>(path, { params: { q, cursor }, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setPlayers((old) => (cursor ? [...old, ...data.players] : data.players));
        setNext(data.next);
        setLoading(false);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(e));
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [path, q, cursor, retry]);
  return (
    <Card className="divide-y divide-line">
      {players.map((p) => (
        <Link
          key={p.id}
          to={p.id === user?.publicId ? '/profile' : '/players/' + p.id}
          className="flex items-center gap-3 py-3 hover:text-lime"
        >
          <span className="grid place-items-center shrink-0 rounded-full size-10 uppercase font-bold text-lime bg-lime-dim">
            <AvatarFace portrait={p.portrait} name={p.name} />
          </span>
          <b className="truncate">
            {p.name}
            {p.id === user?.publicId ? ' · You' : ''}
          </b>
          <ChevronRight className="ml-auto shrink-0" size={16} />
        </Link>
      ))}
      {loading ? (
        <p role="status">Loading players…</p>
      ) : error ? (
        <p role="alert">
          {error}{' '}
          <button
            className="text-lime"
            onClick={() => {
              setLoading(true);
              setError('');
              setRetry((r) => r + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : next ? (
        <button
          className="text-lime w-full pt-4"
          onClick={() => {
            setLoading(true);
            setCursor(next);
          }}
        >
          Show more
        </button>
      ) : !players.length ? (
        <div className="flex gap-2 items-center justify-center text-ink-secondary py-6">
          <Users size={18} />
          {q ? 'No matching players.' : 'No players yet.'}
        </div>
      ) : null}
    </Card>
  );
}
