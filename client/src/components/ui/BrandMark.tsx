interface BrandMarkProps {
  compact?: boolean;
  animated?: boolean;
}

export function BrandMark({ compact = false, animated = false }: BrandMarkProps) {
  return (
    <span className="inline-flex items-center gap-2 select-none align-middle">
      <span className="inline-flex size-10 shrink-0 sm:size-11">
        <img
          src={animated ? '/favicon.svg#reps' : '/favicon.svg'}
          width="44"
          height="44"
          alt={compact ? 'REP-CLASH' : ''}
          className="size-full"
        />
      </span>
      {!compact && (
        <span className="sport text-[1.75rem] leading-none">
          REP<span className="text-lime">-CLASH</span>
        </span>
      )}
    </span>
  );
}
