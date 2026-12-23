import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Award, Crown, Flag, Heart, MessageCircle, RefreshCw, Send, Trash2, TrendingUp, Users } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { Card } from '../components/ui/Card';
import { AvatarFace } from '../components/ui/AvatarFace';
import './activity.css';

const reactions = { fire: '🔥', strong: '💪', champion: '🏆', respect: '⚔️' };
const themes = {
  best: [TrendingUp, 'Personal record', 'text-lime'],
  badge: [Award, 'Achievement', 'text-amber-300'],
  level: [Flag, 'Campaign', 'text-sky-300'],
  boss: [Crown, 'Boss victory', 'text-orange-300'],
} as const;
type Reaction = keyof typeof reactions;
type Player = { name: string; id: string; portrait?: string };
type Stats = {
  counts: Partial<Record<Reaction, number>>;
  mine: Reaction | null;
  gaveKudos: boolean;
  kudos: number;
  comments: number;
};
type Post = {
  id: string; player: Player; at: string; kind: keyof typeof themes;
  title: string; detail: string; stats: Stats;
};
type Reply = { id: string; player?: Player; at: string; text: string; canDelete: boolean };
type Page<T> = { items: T[]; next: string | null };
const stamp = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

function usePages<T extends { id: string }>(url: string) {
  const [page, setPage] = useState<Page<T>>({ items: [], next: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const current = useRef<AbortController | null>(null);
  const fetchPage = useCallback((cursor?: string) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    return api.get<Page<T>>(url, { params: { cursor }, signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setPage(old => {
        if (!cursor) return data;
        const ids = new Set(old.items.map(x => x.id));
        return { next: data.next, items: [...old.items, ...data.items.filter(x => !ids.has(x.id))] };
      });
    }).catch(err => {
      if (!controller.signal.aborted) setError(getApiErrorMessage(err));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
  }, [url]);
  useEffect(() => {
    void fetchPage();
    return () => current.current?.abort();
  }, [fetchPage]);
  function load(cursor?: string) {
    setLoading(true);
    setError('');
    return fetchPage(cursor);
  }
  const controls = (
    <div className="text-center text-sm" aria-live="polite">
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {loading ? 'Loading…' : (error || page.next) &&
        <button className="action secondary small" onClick={() => load(page.next ?? undefined)}>
          {error ? 'Try again' : 'Load older'}
        </button>}
    </div>
  );
  return { ...page, loading, error, controls, load };
}

function Comments({ post, update }: { post: string; update: (stats: Stats) => void }) {
  const url = '/activity/' + post + '/comments';
  const thread = usePages<Reply>(url);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(id?: string) {
    if (busy || (!id && !text.trim())) return;
    setBusy(true);
    setError('');
    try {
      const { data } = id ? await api.delete<Stats>(url + '/' + id) : await api.post<Stats>(url, { text });
      update(data);
      if (!id) setText('');
      await thread.load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Comments" className="space-y-3 border-t border-line pt-4 text-sm">
      <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); void save(); }}>
        <input aria-label="Comment" placeholder="Cheer them on…" maxLength={280} disabled={busy}
          value={text} onChange={e => setText(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-line bg-black/20 px-3 py-3 text-base focus:border-lime" />
        <button className="action" aria-label="Post comment" disabled={busy || !text.trim()}><Send size={17} /></button>
      </form>
      <p className="text-xs text-ink-secondary">Visible to the player and their followers.</p>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {thread.items.map(c => (
        <div key={c.id} className="flex items-start gap-2">
          <div className="min-w-0 flex-1 wrap-anywhere">
            {c.player ? <Link className="font-bold hover:text-lime" to={'/players/' + c.player.id}>{c.player.name}</Link> : 'Former player'}
            <time className="ml-2 text-xs text-ink-secondary" dateTime={c.at}>{stamp.format(new Date(c.at))}</time>
            <p className="whitespace-pre-wrap">{c.text}</p>
          </div>
          {c.canDelete && <button aria-label="Delete comment" disabled={busy}
            className="p-3 text-ink-muted hover:text-red-300" onClick={() => save(c.id)}><Trash2 size={16} /></button>}
        </div>
      ))}
      {thread.controls}
    </section>
  );
}

function ActivityCard({ post }: { post: Post }) {
  const [Icon, label, color] = themes[post.kind];
  const [local, setLocal] = useState({ post, stats: post.stats });
  const stats = local.post === post ? local.stats : post.stats;
  const setStats = (stats: Stats) => setLocal({ post, stats });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState('');
  const [error, setError] = useState('');
  async function react(change: { reaction: Reaction | null } | { kudos: boolean }, emoji: string) {
    if (busy) return;
    setBusy(true);
    setBurst('');
    setError('');
    try {
      const { data } = await api.put<Stats>('/activity/' + post.id, change);
      setStats(data);
      setBurst(emoji);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card padding="sm" className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lime/10 font-bold text-lime" aria-hidden>
          <AvatarFace portrait={post.player.portrait} name={post.player.name} />
        </span>
        <div className="min-w-0">
          <Link className="block truncate font-bold hover:text-lime" to={'/players/' + post.player.id}>{post.player.name}</Link>
          <time dateTime={post.at} className="text-xs text-ink-secondary">{stamp.format(new Date(post.at))}</time>
        </div>
      </div>
      <div className={'relative isolate overflow-hidden rounded-xl bg-black/25 p-4 ' + color}>
        <Icon className="absolute -right-3 -bottom-4 -z-10 -rotate-12 opacity-10" size={110} />
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"><Icon size={16} />{label}</div>
        <h2 className="sport my-2 text-3xl text-white wrap-anywhere">{post.title}</h2>
        <p className="text-sm text-ink-secondary">{post.detail}</p>
      </div>
      <div className="relative grid grid-cols-4 gap-1.5">
        {(Object.keys(reactions) as Reaction[]).map(key => {
          const active = stats.mine === key;
          return (
            <button key={key} aria-pressed={active} disabled={busy}
              className="feed-choice flex min-h-14 flex-col items-center justify-center rounded-xl border border-line"
              onClick={() => react({ reaction: active ? null : key }, active ? '' : reactions[key])}>
              <span className="text-base"><span aria-hidden>{reactions[key]}</span> {stats.counts[key] ?? 0}</span>
              <span className="text-[11px] capitalize">{key}</span>
            </button>
          );
        })}
        {burst && <span aria-hidden className="feed-burst" onAnimationEnd={() => setBurst('')}>{burst}</span>}
      </div>
      <div className="flex flex-wrap justify-between gap-1 text-sm font-semibold">
        <button className="feed-choice flex min-h-11 items-center gap-2 rounded-xl px-2" aria-pressed={stats.gaveKudos}
          disabled={busy} onClick={() => react({ kudos: !stats.gaveKudos }, stats.gaveKudos ? '' : '💚')}>
          <Heart size={17} fill={stats.gaveKudos ? 'currentColor' : 'none'} /> Kudos {stats.kudos}
        </button>
        <button className="flex min-h-11 items-center gap-2 px-2 hover:text-lime" aria-expanded={open} onClick={() => setOpen(!open)}>
          <MessageCircle size={17} /> Comments {stats.comments}
        </button>
      </div>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {open && <Comments post={post.id} update={setStats} />}
    </Card>
  );
}

export default function ActivityPage() {
  const feed = usePages<Post>('/activity');
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between text-sm">
        <Link to="/dashboard" className="flex items-center gap-2 py-3"><ArrowLeft size={16} /> Home</Link>
        <Link to="/players" className="flex items-center gap-2 py-3 text-lime"><Users size={17} /> Find players</Link>
      </div>
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="sport text-4xl">Activity feed</h1>
          <p className="text-sm text-ink-secondary">You and the players you follow</p>
        </div>
        <button aria-label="Refresh feed" className="action secondary" disabled={feed.loading} onClick={() => feed.load()}>
          <RefreshCw size={18} className={feed.loading ? 'motion-safe:animate-spin' : ''} />
        </button>
      </header>
      {!feed.loading && !feed.error && !feed.items.length && (
        <Card className="space-y-4 text-center">
          <Award className="mx-auto text-lime" size={36} />
          <h2 className="text-lg font-bold">Your first milestone starts here</h2>
          <p className="text-sm text-ink-secondary">Log a workout or follow other players to see their wins here.</p>
          <Link className="action" to="/workout">Start workout</Link>
        </Card>
      )}
      {feed.items.map(post => <ActivityCard key={post.id} post={post} />)}
      {feed.controls}
    </div>
  );
}
