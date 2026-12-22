import { useEffect, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { Emblem, type DisplayBadge } from './Collection';
import './badgeReveal.css';

export function BadgeReveal({ badges }: { badges: DisplayBadge[] }) {
  const [index, setIndex] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? badges.length : 0,
  );
  const badge = badges[index];
  useEffect(() => {
    if (index >= badges.length || badges.length === 1) return;
    const timer = window.setTimeout(() => setIndex(index + 1), 2800);
    return () => window.clearTimeout(timer);
  }, [index, badges.length]);
  return (
    <section aria-label="New achievements" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sparkles className="text-lime" size={18} />
          Badges earned · {badges.length}
        </h2>
        {badges.length > 1 && (
          <button
            className="text-sm text-lime font-semibold py-2 px-1"
            onClick={() => setIndex(badge ? badges.length : 0)}
          >
            {badge ? 'Show all' : 'Replay'}
          </button>
        )}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {badge ? (
          <div
            key={badge.key}
            className="earned-badge relative isolate overflow-hidden flex items-center gap-4 rounded-2xl p-4 sm:p-6"
            style={{ color: badge.color }}
          >
            <Emblem item={badge} />
            <div className="min-w-0 grow">
              <p className="text-[10px] font-bold tracking-widest uppercase">
                {badge.rarity} · {index + 1} of {badges.length}
              </p>
              <h3 className="sport text-3xl text-ink leading-none my-1 break-words">
                {badge.name}
              </h3>
              <p className="text-xs text-ink-secondary">Title · {badge.title}</p>
            </div>
            {badges.length > 1 && (
              <button
                className="shrink-0 rounded-full bg-white/10 size-10 grid place-items-center"
                aria-label={index + 1 === badges.length ? 'Show all badges' : 'Next badge'}
                onClick={() => setIndex(index + 1)}
              >
                <ChevronRight size={20} />
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {badges.map((b) => (
              <article key={b.key} className="rep-card" style={{ color: b.color }}>
                <Emblem item={b} />
                <strong className="text-sm text-ink">{b.name}</strong>
                <span className="text-xs">{b.rarity}</span>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
