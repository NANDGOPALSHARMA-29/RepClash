import { AvatarFace } from '../ui/AvatarFace';
import { completedFirst } from '../../lib/achievements';
import { useState, useRef, useEffect } from 'react';
import {
  Droplet,
  Award,
  Mountain,
  Cog,
  Sunrise,
  RotateCcw,
  Axe,
  Castle,
  Check,
  LockKeyhole,
  Flame,
  Shield,
  Crown,
  Gem,
  Swords,
  Rocket,
  Dumbbell,
  Trophy,
  Target,
  Zap,
  Star,
  Medal,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Equipment, Reward } from '../../lib/achievements';
import type { Progress } from '../../lib/playerProgress';
import { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import './collection.css';

const glyphs: Record<string, LucideIcon> = {
  drop: Droplet,
  award: Award,
  mountain: Mountain,
  cog: Cog,
  sunrise: Sunrise,
  comeback: RotateCcw,
  axe: Axe,
  castle: Castle,
  flame: Flame,
  shield: Shield,
  crown: Crown,
  gem: Gem,
  swords: Swords,
  rocket: Rocket,
  dumbbell: Dumbbell,
  trophy: Trophy,
  target: Target,
  zap: Zap,
  star: Star,
};
type Props = { stats: Progress };
type Customize = Props & { equip: (selection: Equipment) => Promise<void> };
export type DisplayBadge = Pick<
  Reward,
  'key' | 'name' | 'icon' | 'color' | 'title' | 'rarity' | 'frame'
>;
type Look = {
  portrait?: string;
  badges: (DisplayBadge & { owned: boolean })[];
  achievements: { equipment: Equipment };
};
function worn(stats: Look, slot: keyof Equipment) {
  return stats.badges.find((b) => b.owned && b.key === stats.achievements.equipment[slot]);
}
export function Emblem({ item }: { item: DisplayBadge }) {
  const Icon = Object.hasOwn(glyphs, item.icon) ? glyphs[item.icon]! : Medal;
  return (
    <span aria-hidden className={'rep-medal ' + item.frame} style={{ color: item.color }}>
      <span>
        <Icon size="48%" strokeWidth={2.25} />
      </span>
    </span>
  );
}
export function PlayerAvatar({
  stats,
  name,
  showBadge = true,
}: {
  name?: string;
  showBadge?: boolean;
  stats: Look;
}) {
  const frame = worn(stats, 'frame'),
    badge = worn(stats, 'badge');
  return (
    <div className={'rep-frame ' + (frame?.frame ?? '')} style={{ color: frame?.color }}>
      <span className="uppercase font-bold text-xl">
        <AvatarFace portrait={stats.portrait} name={name} />
      </span>
      {showBadge && badge && <Emblem item={badge} />}
    </div>
  );
}
export function PlayerTitle({ stats, inline = false }: { stats: Look; inline?: boolean }) {
  const title = worn(stats, 'title');
  if (inline)
    return title ? <span className="capitalize text-ink-secondary"> · {title.title}</span> : null;
  return title ? (
    <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: title.color }}>
      {title.title}
    </div>
  ) : null;
}

const slots = ['badge', 'frame', 'title'] as const;
function RewardDetails({
  stats,
  equip,
  item,
  close,
}: Customize & { item: Reward; close: () => void }) {
  const initial = useAuth().user?.name;
  const ref = useRef<HTMLDialogElement>(null);
  const [selection, setSelection] = useState(stats.achievements.equipment);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const preview = { ...stats, achievements: { ...stats.achievements, equipment: selection } };
  async function save() {
    setSaving(true);
    try {
      await equip(selection);
      close();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save rewards. Try again.'));
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label="Customize profile"
      className="m-auto w-[min(92vw,390px)] p-6 rounded-3xl bg-surface border border-line text-ink backdrop:bg-black/80"
    >
      <button aria-label="Close" className="absolute right-3 top-3 p-2" onClick={close}>
        <X size={20} />
      </button>
      <div className="flex items-center gap-4 mb-5">
        <PlayerAvatar stats={preview} name={initial} />
        <div>
          <PlayerTitle stats={preview} />
          <b>Profile preview</b>
        </div>
      </div>
      <h3 className="sport text-3xl" style={{ color: item.color }}>
        {item.name}
      </h3>
      <p className="text-sm text-ink-secondary my-2">
        Choose what to wear. Other slots stay as they are.
      </p>
      {slots.map((slot) => (
        <label
          className="flex items-center justify-between gap-2 py-3 border-b border-line"
          key={slot}
        >
          <span className="capitalize font-semibold">{slot}</span>
          <span className="text-xs text-ink-secondary">
            {slot === 'frame' ? item.frame : slot === 'title' ? item.title : item.name}
          </span>
          <input
            className="size-5 accent-lime"
            type="checkbox"
            checked={selection[slot] === item.key}
            onChange={(e) =>
              setSelection({ ...selection, [slot]: e.target.checked ? item.key : null })
            }
          />
        </label>
      ))}
      {error && (
        <p role="alert" className="text-sm text-status-warn mt-3">
          {error}
        </p>
      )}
      <button className="action w-full mt-5" disabled={saving} onClick={save}>
        {saving ? 'Saving…' : 'Save look'}
      </button>
    </dialog>
  );
}
export function BadgeCollection({ stats, equip }: Customize) {
  const [selected, setSelected] = useState<string>();
  const current = stats.badges.find((b) => b.key === selected && b.owned);
  const [filter, setFilter] = useState('All');
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === '#achievements') ref.current?.scrollIntoView();
  }, []);
  const shown =
    filter === 'All'
      ? completedFirst(stats.badges)
      : stats.badges.filter((b) =>
          filter === 'Streaks' ? b.metric === 'streak' : filter === 'Unlocked' ? b.owned : !b.owned,
        );
  return (
    <section id="achievements" ref={ref} className="space-y-4 scroll-mt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="sport text-3xl">Achievements</h2>
        <span className="text-lime font-semibold tabular-nums">
          {stats.badges.filter((b) => b.owned).length} / {stats.badges.length}
        </span>
      </div>
      <p className="text-sm text-ink-secondary">
        Each unlock gives you a badge, a profile frame and a title. Keep them even if your streak
        ends.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {['All', 'Streaks', 'Unlocked', 'Locked'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className="text-xs px-3 py-2 rounded-full bg-white/5 aria-pressed:bg-lime aria-pressed:text-canvas font-bold"
          >
            {f}
          </button>
        ))}
      </div>
      {!shown.length && (
        <p className="text-ink-secondary text-sm">
          {!stats.badges.length
            ? 'Connect to load your collection.'
            : filter === 'Locked'
              ? 'All achievements unlocked!'
              : 'No rewards here yet.'}
        </p>
      )}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {shown.map((b) => {
          const active = slots.filter((slot) => stats.achievements.equipment[slot] === b.key);
          const progress = b.metric === 'streak' ? stats.currentStreak : b.value;
          return (
            <article
              key={b.key}
              className="rep-card"
              style={{ color: b.color }}
              data-owned={b.owned}
            >
              <div className="flex items-center justify-between w-full uppercase text-[10px] font-bold tracking-wider">
                <span>{b.rarity}</span>
                {b.owned ? <Check size={15} /> : <LockKeyhole size={14} />}
              </div>
              <Emblem item={b} />
              <h3 className="font-bold text-ink leading-tight">{b.name}</h3>
              <p className="text-xs text-ink-secondary grow">
                {b.goal}
                {b.metric !== 'league' && ' · ' + b.target}
              </p>
              {b.owned ? (
                <button
                  onClick={() => setSelected(b.key)}
                  aria-label={'Customize ' + b.name}
                  className="w-full bg-current/10 rounded-xl py-2.5 text-xs font-bold hover:bg-current/20"
                >
                  {active.length ? 'Equipped · ' + active.length + '/3' : 'Customize'}
                </button>
              ) : b.metric === 'league' ? (
                <span className="text-xs py-2">Season reward</span>
              ) : (
                <div className="w-full space-y-2 py-1">
                  <div className="overflow-hidden bg-white/10 h-1 rounded-full">
                    <div
                      className="h-full bg-current rounded-full"
                      style={{ width: Math.min(100, (progress / b.target) * 100) + '%' }}
                    />
                  </div>
                  <p className="text-xs">
                    {b.done ? 'Sync to unlock' : progress + ' / ' + b.target}
                  </p>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {current && (
        <RewardDetails
          item={current}
          stats={stats}
          equip={equip}
          close={() => setSelected(undefined)}
        />
      )}
    </section>
  );
}
