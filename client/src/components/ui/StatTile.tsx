import type { ComponentType } from 'react';
import { Card } from './Card';

interface StatTileProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  accent?: boolean;
}

export function StatTile({ label, value, sublabel, icon: Icon, accent = false }: StatTileProps) {
  return (
    <Card highlight={accent} padding="sm" className="min-w-0 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-secondary">
          {label}
        </span>
        <span
          className={[
            'flex size-7 shrink-0 items-center justify-center rounded-lg border',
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
            'metric break-all font-display text-4xl xl:text-5xl font-bold leading-none tracking-tight tabular-nums',
            accent ? 'text-lime' : 'text-ink',
          ].join(' ')}
        >
          <span key={value} className="metric inline-block max-w-full">
            {value}
          </span>
        </div>
        {sublabel ? <p className="mt-1.5 text-xs text-ink-muted">{sublabel}</p> : null}
      </div>
    </Card>
  );
}
