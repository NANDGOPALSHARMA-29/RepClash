import { INDIA_ZONE } from '../lib/indiaTime';
import { useWorkouts } from '../hooks/useWorkouts';
import { sessionRewards, type RecordSet, REP_XP } from '../lib/playerProgress';
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Gauge, Loader2, RotateCcw, Save, Timer, Trophy } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatTile } from '../components/ui/StatTile';
import { useAuth } from '../context/AuthContext';
import { markWorkoutSynced, saveLocalWorkout } from '../db/indexedDB';
import { api, getApiErrorMessage } from '../lib/api';
import { formatDuration, formatRpm } from '../lib/format';
import type { WorkoutSession, WorkoutEvidence } from '../types/workout';

interface DraftSession extends WorkoutEvidence {
  clientSessionId: string;
  reps: number;
  duration: number;
  startedAt: string;
  completedAt: string;
}

export function WorkoutSummaryPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const history = useWorkouts();
  const ghost: RecordSet | undefined = location.state?.ghost;
  const draft = (location.state as { draftSession?: DraftSession } | null)?.draftSession;

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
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
          Complete a workout to view your summary and add it to your history.
        </p>
        <Link className="action" to="/workout">
          Start Workout
        </Link>
      </div>
    );
  }

  const reward =
    !history.loading && !history.sessions.some((s) => s.clientSessionId === draft.clientSessionId)
      ? sessionRewards(history.stats, draft)
      : undefined;

  async function handleSaveSession() {
    if (!draft || saving) return;
    setSaving(true);
    setFeedback(null);

    const localRecord: WorkoutSession = {
      id: draft.clientSessionId,
      userId: user?.id,
      ...draft,
      syncStatus: 'pending',
    };

    let stored = false;
    try {
      // Save immediately to IndexedDB for offline safety.
      await saveLocalWorkout(localRecord);
      stored = true;
    } catch {
      // Continue trying MongoDB even if IndexedDB is blocked in private mode.
    }

    try {
      if (navigator.onLine || !stored) {
        const { data } = await api.post<{ workout: { id: string } }>('/workouts', draft, {
          timeout: 8000,
        });
        await markWorkoutSynced(draft.clientSessionId, data.workout.id).catch(() => {});
      }
    } catch (err) {
      if (!stored) {
        setSaving(false);
        setFeedback(
          'Workout not saved. Allow device storage or reconnect and retry. ' +
            getApiErrorMessage(err),
        );
        return;
      }
    }
    window.dispatchEvent(new Event('workout-saved'));
    if (mounted.current) navigate('/dashboard', { replace: true });
  }

  const completed = new Date(draft.completedAt);
  const datePart = completed.toLocaleDateString('en-IN', {
    timeZone: INDIA_ZONE,
    month: 'short',
    day: 'numeric',
  });
  const timePart = completed.toLocaleTimeString('en-IN', {
    timeZone: INDIA_ZONE,
    hour12: true,
    hour: '2-digit',
    minute: '2-digit',
  });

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
        <Badge tone="lime">{saving ? 'Saving…' : 'Ready to Save'}</Badge>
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
        <p className="mt-1 text-xs uppercase tracking-widest text-ink-secondary">
          Push-ups · +{draft.reps} reps toward your volume
        </p>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatTile label="Duration" value={formatDuration(draft.duration)} icon={Timer} />
        <StatTile
          label="Avg Pace"
          value={draft.duration ? formatRpm(draft.reps, draft.duration) : '—'}
          sublabel="Reps per minute"
          icon={Gauge}
        />
        <StatTile label="Completed" value={datePart} sublabel={timePart + ' IST'} icon={Calendar} />
      </div>

      {ghost && (
        <Card className="text-center">
          <h2 className="sport text-3xl">
            {draft.duration < ghost.duration
              ? 'Race ended early'
              : draft.reps > ghost.reps
                ? 'Ghost beaten!'
                : draft.reps === ghost.reps
                  ? 'Dead heat'
                  : 'Ghost wins'}
          </h2>
          <p>
            You {draft.reps} · Ghost target {ghost.reps} in {formatDuration(ghost.duration)}
          </p>
          <Link className="text-lime" to="/workout" state={{ ghost }}>
            Race again →
          </Link>
        </Card>
      )}
      {draft.reps > 0 && (
        <Card highlight role="status" className="space-y-2 text-center">
          <p className="text-xs text-ink-secondary">Rewards when you save</p>
          <h2 className="sport text-4xl text-lime">
            {reward?.level && 'Level ' + reward.level + ' · '}+{reward?.xp ?? draft.reps * REP_XP}{' '}
            {reward ? 'XP' : 'rep XP'}
          </h2>
          {reward?.record && <b>New personal best!</b>}
          {reward?.missions.map((m) => (
            <p key={m.name}>
              {m.name} · +{m.xp} XP
            </p>
          ))}
          {reward?.badges.map((b) => (
            <p key={b.name} className="text-lime">
              Unlock badge · {b.name}
            </p>
          ))}
        </Card>
      )}
      {feedback && (
        <p role="alert" className="text-sm text-center text-status-warn">
          {feedback}
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        <Button size="lg" fullWidth disabled={saving} onClick={() => void handleSaveSession()}>
          {saving ? (
            <Loader2 className="h-4.5 w-4.5 animate-spin" />
          ) : (
            <Save className="h-4.5 w-4.5" />
          )}
          {saving ? 'Saving…' : 'Save & Done'}
        </Button>
        <Link to="/history" className="action secondary">
          View Workout History
        </Link>
        <Link
          className="inline-flex items-center justify-center gap-2 text-lime py-3 sm:col-span-2"
          to="/workout"
        >
          <RotateCcw size={16} />
          New Workout
        </Link>
      </div>
    </div>
  );
}
