import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import {
  Bell,
  SmilePlus,
  X,
  Flame,
  Search,
  Award,
  Crown,
  Flag,
  Heart,
  MessageCircle,
  RefreshCw,
  Send,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import { ShareAction } from '../components/ui/ShareAction';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/ui/Card';
import { AvatarFace } from '../components/ui/AvatarFace';
import './activity.css';

const reactions = { fire: '🔥', strong: '💪', champion: '🏆', respect: '⚔️' };
const themes = {
  best: [TrendingUp, 'Personal record', 'text-lime'],
  badge: [Award, 'Achievement', 'text-gold'],
  level: [Flag, 'Campaign', 'text-lime'],
  boss: [Crown, 'Boss victory', 'text-epic'],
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
export type Post = {
  id: string;
  player: Player;
  at: string;
  kind: keyof typeof themes;
  title: string;
  detail: string;
  stats: Stats;
};
type Reply = { id: string; player?: Player; at: string; text: string; canDelete: boolean };
type Page<T> = { items: T[]; next: string | null };
const stamp = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

function usePages<T extends { id: string }>(url: string) {
  const [page, setPage] = useState<Page<T>>({ items: [], next: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const current = useRef<AbortController | null>(null);
  const fetchPage = useCallback(
    (cursor?: string) => {
      current.current?.abort();
      const controller = new AbortController();
      current.current = controller;
      return api
        .get<Page<T>>(url, { params: { cursor }, signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted)
            setPage((old) => {
              if (!cursor) return data;
              const ids = new Set(old.items.map((x) => x.id));
              return {
                next: data.next,
                items: [...old.items, ...data.items.filter((x) => !ids.has(x.id))],
              };
            });
        })
        .catch((err) => {
          if (!controller.signal.aborted) setError(getApiErrorMessage(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    },
    [url],
  );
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
      {error && (
        <p role="alert" className="text-status-danger">
          {error}
        </p>
      )}
      {loading
        ? 'Loading…'
        : (error || page.next) && (
            <button className="action secondary small" onClick={() => load(page.next ?? undefined)}>
              {error ? 'Try again' : 'Load older'}
            </button>
          )}
    </div>
  );
  function replaceItem(item: T) {
    setPage((prev) => ({
      ...prev,
      items: prev.items.map((old) => (old.id === item.id ? item : old)),
    }));
  }
  return { ...page, loading, error, controls, load, replaceItem };
}

function Comments({
  post,
  update,
  close,
}: {
  post: string;
  update: (stats: Stats) => void;
  close: () => void;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = sheet.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    node.showModal();
    return () => {
      node.close();
      document.body.style.overflow = previous;
    };
  }, []);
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
      const { data } = id
        ? await api.delete<Stats>(url + '/' + id)
        : await api.post<Stats>(url, { text });
      update(data);
      if (!id) setText('');
      toast.success(id ? 'Comment removed' : 'Comment posted');
      await thread.load();
      if (!id) list.current?.scrollTo({ top: 0, behavior: 'instant' });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <motion.dialog
      ref={sheet}
      className="comment-sheet"
      aria-label="Comments"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.currentTarget === e.target) close();
      }}
      initial={reduced ? false : { y: '100%' }}
      animate={{ y: 0 }}
      exit={reduced ? undefined : { y: '100%' }}
      transition={{ duration: 0.23, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="sheet-content">
        <div className="flex items-center justify-between px-4 py-2 border-b border-line">
          <h2 className="section-title">Comments</h2>
          <button
            type="button"
            aria-label="Close comments"
            className="grid size-11 place-items-center"
            onClick={close}
          >
            <X size={19} />
          </button>
        </div>
        <div className="order-last border-t border-line p-4 space-y-2">
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <input
              aria-label="Comment"
              placeholder="Cheer them on…"
              maxLength={280}
              disabled={busy}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-line bg-black/20 px-3 py-3 text-base focus:border-lime"
            />
            <button className="action" aria-label="Post comment" disabled={busy || !text.trim()}>
              <Send size={17} />
            </button>
          </form>
          <p className="text-xs text-ink-secondary">Visible to the player and their followers.</p>
          {error && (
            <p role="alert" className="text-status-danger">
              {error}
            </p>
          )}
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-4" ref={list}>
          {!thread.loading && !thread.error && !thread.items.length && (
            <p className="text-ink-secondary text-center py-8">Be the first to cheer them on.</p>
          )}
          {thread.items.map((c) => (
            <div key={c.id} className="flex items-start gap-2">
              <span className="grid place-items-center size-9 shrink-0 bg-surface-raised text-lime rounded-full font-semibold">
                <AvatarFace name={c.player?.name} portrait={c.player?.portrait} />
              </span>
              <div className="min-w-0 flex-1 wrap-anywhere">
                {c.player ? (
                  <Link className="font-bold hover:text-lime" to={'/players/' + c.player.id}>
                    {c.player.name}
                  </Link>
                ) : (
                  'Former player'
                )}
                <time className="ml-2 text-xs text-ink-secondary" dateTime={c.at}>
                  {stamp.format(new Date(c.at))}
                </time>
                <p className="whitespace-pre-wrap">{c.text}</p>
              </div>
              {c.canDelete && (
                <button
                  aria-label="Delete comment"
                  disabled={busy}
                  className="p-3 text-ink-muted hover:text-status-danger"
                  onClick={() => save(c.id)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          {thread.controls}
        </div>
      </div>
    </motion.dialog>
  );
}

function ReactionControl({ post, update }: { post: Post; update: (value: Stats) => void }) {
  const { stats } = post;
  const [picker, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const parent = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const selected = stats.mine ?? (stats.gaveKudos ? 'kudos' : null);
  const total = stats.kudos + Object.values(stats.counts).reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (!picker) return;
    const dismiss = (e: PointerEvent) => {
      if (!parent.current?.contains(e.target as Node)) show(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [picker]);

  async function choose(choice: Reaction | 'kudos') {
    if (busy) return;
    if (picker) trigger.current?.focus();
    show(false);
    const next = selected === choice ? null : choice;
    setBusy(true);
    try {
      const { data } = await api.put<Stats>('/activity/' + post.id, {
        kudos: next === 'kudos',
        reaction: next === 'kudos' ? null : next,
      });
      update(data);
    } catch (e) {
      toast.error(getApiErrorMessage(e, 'Could not save your reaction.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="relative flex items-center"
      ref={parent}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          show(false);
          trigger.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <motion.button
        type="button"
        aria-busy={busy}
        disabled={busy}
        whileTap={reduced ? undefined : { scale: 0.94 }}
        aria-pressed={!!selected}
        aria-label={'Kudos, ' + total + ' reactions' + (selected ? ', selected ' + selected : '')}
        className="reaction-main flex items-center gap-1.5 min-h-11 font-semibold aria-pressed:text-lime"
        onClick={() => choose('kudos')}
      >
        <motion.span
          aria-hidden
          key={selected ?? 'none'}
          initial={reduced ? false : { scale: 0.85 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 13 }}
        >
          {stats.mine ? (
            reactions[stats.mine]
          ) : (
            <Heart size={18} fill={stats.gaveKudos ? 'currentColor' : 'none'} />
          )}
        </motion.span>
        <span className="capitalize">{selected ?? 'Kudos'}</span>
        <span className="tabular-nums" aria-live="polite">
          {total}
        </span>
      </motion.button>
      <button
        ref={trigger}
        disabled={busy}
        aria-label="Choose reaction"
        aria-expanded={picker}
        className="grid min-h-11 w-10 place-items-center text-ink-secondary hover:text-lime"
        onClick={() => show(!picker)}
      >
        <SmilePlus size={17} />
      </button>
      <AnimatePresence>
        {picker && (
          <motion.div
            role="group"
            aria-label="Reactions"
            className="reaction-menu"
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: 6 }}
            transition={{ duration: 0.14 }}
          >
            {(['kudos', 'fire', 'strong', 'champion', 'respect'] as const).map((choice) => (
              <motion.button
                type="button"
                key={choice}
                aria-label={choice}
                title={choice}
                aria-pressed={selected === choice}
                disabled={busy}
                onClick={() => choose(choice)}
                whileHover={reduced ? undefined : { y: -3 }}
                whileTap={reduced ? undefined : { scale: 0.92 }}
              >
                {choice === 'kudos' ? (
                  <Heart size={20} className="text-lime" fill="currentColor" />
                ) : (
                  reactions[choice]
                )}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ActivityCard({ post, setStats }: { post: Post; setStats: (stats: Stats) => void }) {
  const streak = post.kind === 'badge' && post.detail === 'Consecutive days';
  const [Icon, label, color] = streak
    ? ([Flame, 'Streak milestone', 'text-streak'] as const)
    : themes[post.kind];
  const reps = post.kind === 'best' ? Number(post.detail.match(/^([0-9]+) push-ups/)?.[1]) : 0;
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  return (
    <motion.article
      id={'post-' + post.id}
      className="social-post"
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <header className="flex items-center gap-3">
        <Link
          className="flex min-w-0 flex-1 items-center gap-3 hover:text-lime"
          to={'/players/' + post.player.id}
        >
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-raised font-bold text-lime"
          >
            <AvatarFace portrait={post.player.portrait} name={post.player.name} />
          </span>
          <span className="min-w-0">
            <strong className="block truncate">{post.player.name}</strong>
            <time className="text-xs text-ink-secondary" dateTime={post.at}>
              {stamp.format(new Date(post.at))}
            </time>
          </span>
        </Link>
        <Icon aria-label={label} size={21} className={color + ' shrink-0'} />
      </header>
      <div className="py-4">
        <h2 className="text-base font-semibold leading-snug wrap-anywhere">{post.title}</h2>
        {reps > 0 ? (
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-display text-lime font-extrabold text-[2.75rem] leading-none">
                {reps} <span className="text-lg">REPS</span>
              </p>
              <p className="text-sm text-ink-secondary mt-1">
                {post.detail.replace(/^\d+ push-ups/, 'Single set')}
              </p>
            </div>
            <Link
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-rival text-sm font-semibold bg-rival/10"
              to={'/clash?target=' + reps}
            >
              Beat it · {reps + 1} reps
            </Link>
          </div>
        ) : (
          <p className="mt-1 text-sm text-ink-secondary wrap-anywhere">
            <span className={color}>{label}</span> · {post.detail}
          </p>
        )}
      </div>
      <footer className="flex items-center justify-between gap-1 border-t border-line pt-1 text-sm">
        <ReactionControl post={post} update={setStats} />
        <button
          className="inline-flex gap-1.5 items-center min-h-11 px-1 font-semibold hover:text-lime"
          aria-haspopup="dialog"
          aria-label={'Comments ' + post.stats.comments}
          onClick={() => setOpen(true)}
        >
          <MessageCircle size={17} />
          <span className="hidden sm:inline">Comments</span>
          {post.stats.comments}
        </button>
        <ShareAction
          text={post.player.name + ' · ' + post.title + ' · ' + post.detail}
          path={'/players/' + post.player.id}
        />
      </footer>
      <AnimatePresence>
        {open && (
          <Comments key="comments" post={post.id} update={setStats} close={() => setOpen(false)} />
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export default function ActivityPage() {
  const feed = usePages<Post>('/activity');
  const { user } = useAuth();
  const [responses, showResponses] = useState(false);
  const mine = feed.items.filter(
    (p) =>
      p.player.id === user?.publicId &&
      (p.stats.comments || p.stats.kudos || Object.values(p.stats.counts).some(Boolean)),
  );
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <header className="flex items-center gap-1">
        <h1 className="sport text-4xl flex-1">Feed</h1>
        <Link className="p-3" to="/players" aria-label="Find players">
          <Search size={20} />
        </Link>
        <button
          aria-label="Recent responses"
          aria-expanded={responses}
          className="p-3 aria-expanded:text-lime"
          onClick={() => showResponses(!responses)}
        >
          <Bell size={20} />
        </button>
        <button
          aria-label="Refresh feed"
          className="p-3"
          disabled={feed.loading}
          onClick={() => feed.load()}
        >
          <RefreshCw size={18} className={feed.loading ? 'motion-safe:animate-spin' : ''} />
        </button>
      </header>
      {responses && (
        <Card className="space-y-2">
          <h2 className="section-title">Responses to your posts</h2>
          <p className="text-xs text-ink-secondary">From the activity loaded in this feed</p>
          {mine.length ? (
            mine.map((p) => (
              <a href={'#post-' + p.id} className="block py-2" key={p.id}>
                <strong>{p.title}</strong>
                <p className="text-sm text-ink-secondary">
                  {p.stats.kudos} kudos · {p.stats.comments} comments ·{' '}
                  {Object.values(p.stats.counts).reduce((a, b) => a + b, 0)} reactions
                </p>
              </a>
            ))
          ) : (
            <p>No responses here yet.</p>
          )}
        </Card>
      )}
      {feed.loading && !feed.items.length && (
        <div className="h-64 rounded-2xl bg-surface motion-safe:animate-pulse" />
      )}
      {!feed.loading && !feed.error && !feed.items.length && (
        <Card className="space-y-4 text-center">
          <Award className="mx-auto text-lime" size={36} />
          <h2 className="text-lg font-bold">Your first milestone starts here</h2>
          <p className="text-sm text-ink-secondary">
            Log a workout or follow other players to see their wins here.
          </p>
          <Link className="action" to="/workout">
            Start workout
          </Link>
        </Card>
      )}
      <div className="space-y-4">
        {feed.items.map((post) => (
          <ActivityCard
            key={post.id}
            post={post}
            setStats={(stats) => feed.replaceItem({ ...post, stats })}
          />
        ))}
      </div>
      {feed.controls}
    </div>
  );
}
