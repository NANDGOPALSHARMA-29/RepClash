interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lime text-canvas">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M4 18L9.5 6H14L10.5 13.5H15L9.5 18H4Z" fill="currentColor" />
          <path d="M15 6H20L14.5 18H10.5L15 6Z" fill="currentColor" fillOpacity="0.45" />
        </svg>
      </span>
      {!compact ? (
        <span className="font-display text-2xl font-extrabold tracking-wide text-ink leading-none">
          REP<span className="text-lime">-CLASH</span>
        </span>
      ) : null}
    </div>
  );
}
