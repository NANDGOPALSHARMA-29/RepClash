import { CheckCircle2, CloudUpload, HardDrive, Timer, Trash2 } from 'lucide-react';
import { formatDuration, formatRpm, formatSessionDate } from '../../lib/format';
import type { WorkoutSession } from '../../types/workout';
import { Badge } from '../ui/Badge';

interface SessionRowProps {
  session: WorkoutSession;
  compact?: boolean;
  onDelete?: (session: WorkoutSession) => void;
}

const syncMeta = {
  synced: { label: 'Synced', tone: 'ok' as const, Icon: CheckCircle2 },
  pending: { label: 'Pending', tone: 'warn' as const, Icon: CloudUpload },
  local: { label: 'Local', tone: 'neutral' as const, Icon: HardDrive },
};

export function SessionRow({ session, onDelete, compact = false }: SessionRowProps) {
  const timestamp = formatSessionDate(session.completedAt);
  const { label, tone, Icon } = syncMeta[session.syncStatus];

  return (
    <div className="flex items-center justify-between gap-1 py-3.5 px-2 sm:px-5 hover:bg-surface-raised/60 transition-colors">
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-raised border border-line">
          <span className="font-display text-2xl font-bold leading-none text-lime tabular-nums">
            {session.reps}
          </span>
          <span className="text-[9px] uppercase tracking-wider text-ink-muted mt-0.5">reps</span>
        </div>

        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">
            {compact ? timestamp.replace(/ IST$/, '').replace(/, 0(\d:)/, ', $1') : timestamp}
          </p>
          <div className="mt-0.5 flex items-center gap-2 flex-wrap text-xs text-ink-muted tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Timer className="h-3.5 w-3.5" />
              {formatDuration(session.duration)}
            </span>
            <span>{formatRpm(session.reps, session.duration)} reps/min</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {(!compact || session.syncStatus !== 'synced') && (
          <Badge tone={tone}>
            <Icon className="h-3 w-3" />
            <span className="sr-only sm:not-sr-only">{label}</span>
          </Badge>
        )}
        {onDelete ? (
          <button
            type="button"
            onClick={() => onDelete(session)}
            aria-label="Delete workout session"
            className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:text-status-danger hover:bg-status-danger/10 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
