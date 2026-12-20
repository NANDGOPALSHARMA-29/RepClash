import type { LucideIcon } from 'lucide-react';
import { Card } from './Card';

interface StatTileProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: boolean;
}

export function StatTile({ label, value, sublabel, icon: Icon, accent = false }: StatTileProps) {
  return (
    <Card highlight={accent} padding="md" className="flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
          {label}
        </span>
        <span
          className={[
            'flex h-8 w-8 items-center justify-center rounded-lg border',
            accent
              ? 'bg-lime-dim border-lime-border text-lime'
              : 'bg-surface-raised border-line text-ink-secondary',
          ].join(' ')}
        >
          <Icon className="h-4 w-4" strokeWidth={2} />
        </span>
      </div>

      <div>
        <div
          className={[
            'font-display text-4xl sm:text-5xl font-bold leading-none tracking-tight tabular-nums',
            accent ? 'text-lime' : 'text-ink',
          ].join(' ')}
        >
          {value}
        </div>
        {sublabel ? (
          <p className="mt-1.5 text-xs text-ink-muted">{sublabel}</p>
        ) : null}
      </div>
    </Card>
  );
}
