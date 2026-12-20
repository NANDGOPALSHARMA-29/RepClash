import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'lime' | 'ok' | 'warn' | 'danger';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-raised text-ink-secondary border-line',
  lime: 'bg-lime-dim text-lime border-lime-border',
  ok: 'bg-status-ok/10 text-status-ok border-status-ok/25',
  warn: 'bg-status-warn/10 text-status-warn border-status-warn/25',
  danger: 'bg-status-danger/10 text-status-danger border-status-danger/25',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap',
        toneClasses[tone],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}
