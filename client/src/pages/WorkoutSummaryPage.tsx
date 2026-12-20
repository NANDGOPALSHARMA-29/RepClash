import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CloudUpload,
  Gauge,
  Loader2,
  RotateCcw,
  Save,
  Timer,
  Trophy,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatTile } from '../components/ui/StatTile';
import { useAuth } from '../context/AuthContext';
import { markWorkoutSynced, saveLocalWorkout } from '../db/indexedDB';
import { api, getApiErrorMessage } from '../lib/api';
import { formatDuration, formatRpm, formatSessionDate } from '../lib/format';
import type { WorkoutSession } from '../types/workout';

interface DraftSession {
  clientSessionId: string;
  reps: number;
  duration: number;
  startedAt: string;
  completedAt: string;
}

type SaveState = 'unsaved' | 'saving' | 'synced' | 'pending';

export function WorkoutSummaryPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const draft = (location.state as { draftSession?: DraftSession } | null)?.draftSession;

  const [saveState, setSaveState] = useState<SaveState>('unsaved');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!draft) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-5">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-raised border border-line text-ink-muted">
          <Trophy className="h-7 w-7" />
        </div>
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-ink">
          No Session Yet
        </h1>
        <p className="text-sm text-ink-secondary">
          Complete a workout to view your summary and save it to MongoDB.
        </p>
        <Link to="/workout" className="inline-block">
          <Button size="lg">Start Workout</Button>
        </Link>
      </div>
    );
  }

  async function handleSaveSession() {
    if (!draft || saveState === 'saving' || saveState === 'synced') return;

    setSaveState('saving');
    setFeedback(null);

    const localRecord: WorkoutSession = {
      id: draft.clientSessionId,
      userId: user?.id,
      clientSessionId: draft.clientSessionId,
      reps: draft.reps,
      duration: draft.duration,
      startedAt: draft.startedAt,
      completedAt: draft.completedAt,
      syncStatus: 'pending',
    };

    try {
      // Save immediately to IndexedDB for offline safety.
      await saveLocalWorkout(localRecord);
    } catch {
      // Continue trying MongoDB even if IndexedDB is blocked in private mode.
    }

    try {
      const { data } = await api.post<{ workout: { id: string } }>('/workouts', {
        clientSessionId: draft.clientSessionId,
        reps: draft.reps,
        duration: draft.duration,
        startedAt: draft.startedAt,
        completedAt: draft.completedAt,
      });
      await markWorkoutSynced(draft.clientSessionId, data.workout.id).catch(() => {});
      setSaveState('synced');
      setFeedback('Saved to MongoDB.');
    } catch (err) {
      setSaveState('pending');
      setFeedback(`Saved locally — cloud sync pending (${getApiErrorMessage(err)}).`);
    }
  }

  const completedLabel = formatSessionDate(draft.completedAt);
  const [datePart, timePart] = completedLabel.split(',');

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>
        {saveState === 'synced' ? (
          <Badge tone="ok">
            <CheckCircle2 className="h-3 w-3" />
            Synced
          </Badge>
        ) : saveState === 'pending' ? (
          <Badge tone="warn">
            <CloudUpload className="h-3 w-3" />
            Saved Locally
          </Badge>
        ) : (
          <Badge tone="lime">Ready to Save</Badge>
        )}
      </div>

      <Card highlight padding="lg" className="text-center">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-dim border border-lime-border text-lime mb-3">
          <Trophy className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-ink">
          Session Complete
        </h1>

        <div className="mt-5 font-display text-8xl font-extrabold leading-none text-lime tabular-nums">
          {draft.reps}
        </div>
        <p className="mt-1 text-xs uppercase tracking-widest text-ink-secondary">Total Push-Ups</p>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatTile label="Duration" value={formatDuration(draft.duration)} icon={Timer} />
        <StatTile
          label="Avg Pace"
          value={formatRpm(draft.reps, draft.duration)}
          sublabel="Reps per minute"
          icon={Gauge}
        />
        <StatTile
          label="Completed"
          value={datePart ?? 'Today'}
          sublabel={timePart?.trim()}
          icon={Calendar}
        />
      </div>

      {feedback ? (
        <div
          className={[
            'rounded-xl border px-4 py-2.5 text-sm text-center',
            saveState === 'synced'
              ? 'border-status-ok/30 bg-status-ok/10 text-status-ok'
              : 'border-status-warn/30 bg-status-warn/10 text-status-warn',
          ].join(' ')}
        >
          {feedback}
        </div>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-3">
        {saveState === 'synced' ? (
          <Button size="lg" fullWidth onClick={() => navigate('/dashboard')}>
            <CheckCircle2 className="h-4.5 w-4.5" />
            Done
          </Button>
        ) : (
          <Button
            size="lg"
            fullWidth
            disabled={saveState === 'saving'}
            onClick={() => void handleSaveSession()}
          >
            {saveState === 'saving' ? (
              <>
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <Save className="h-4.5 w-4.5" />
                {saveState === 'pending' ? 'Retry Cloud Sync' : 'Save Session'}
              </>
            )}
          </Button>
        )}
        <Link to="/workout" className="flex-1">
          <Button variant="secondary" size="lg" fullWidth>
            <RotateCcw className="h-4.5 w-4.5" />
            New Workout
          </Button>
        </Link>
      </div>
    </div>
  );
}
