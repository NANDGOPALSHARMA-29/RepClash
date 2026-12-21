import './streak.css';

export function StreakFlame({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={'streak-flame ' + (className ?? '')}
      viewBox="0 0 32 40"
      fill="currentColor"
    >
      <path d="M14 1C17 10 2 16 2 26c0 6 4 11 10 13-5-8 4-12 4-19 5 4 3 8 6 9 1-1 2-3 2-4 3 6 0 11-3 14 7-2 10-9 9-16-.5-4-3-9-6-12 1 4-1 6-2 6C23 10 20 5 14 1Z" />
    </svg>
  );
}
