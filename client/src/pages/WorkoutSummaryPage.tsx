import type { Outcome, Quest } from '../lib/campaign';
import { INDIA_ZONE } from '../lib/indiaTime';
import { useWorkouts } from '../hooks/useWorkouts';
import { sessionRewards, type RecordSet, REP_XP } from '../lib/playerProgress';
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, RotateCcw, Save, Trophy } from 'lucide-react';
import { BrandMark } from '../components/ui/BrandMark';
import { BadgeReveal } from '../components/workout/BadgeReveal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ShareResult } from '../components/workout/ShareResult';
import { useAuth } from '../context/AuthContext';
import { markWorkoutSynced, saveLocalWorkout } from '../db/indexedDB';
import { api, getApiErrorMessage } from '../lib/api';
import { formatDuration, formatRpm } from '../lib/format';
import type { WorkoutSession, WorkoutEvidence } from '../types/workout';

interface DraftSession extends WorkoutEvidence {
  ownerId: string;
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

  const quest: Quest | undefined = location.state?.quest;
  const [effort, setEffort] = useState('steady');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  if (!draft || draft.ownerId !== user?.id) {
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

    if (quest) {
      if (!draft.reps) {
        navigate('/campaign', { replace: true });
        return;
      }
      try {
        const { data } = await api.post<Outcome>('/campaign/complete', {
          attempt: quest.attempt, cycles: location.state.cycles, duration: draft.duration, effort,
        }, { timeout: 15000 });
        window.dispatchEvent(new Event('workout-saved'));
        if (mounted.current) navigate('/campaign', { replace: true, state: { outcome: data } });
      } catch (err) {
        setSaving(false);
        setFeedback(getApiErrorMessage(err));
      }
      return;
    }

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

  const duration = formatDuration(draft.duration);
  const repXp = draft.reps * REP_XP;
  const xp = reward?.xp ?? repXp;
  const best = !draft.reps
    ? 'No valid reps this time'
    : !reward
      ? history.loading
        ? 'Checking personal best…'
        : 'Session already recorded'
      : history.error
        ? 'Personal best needs synced history'
        : reward.record
          ? history.stats.best
            ? 'New personal best!   +' + (draft.reps - history.stats.best) + ' reps'
            : 'First personal best!'
          : draft.reps === history.stats.best
            ? 'Personal best matched!'
            : 'Personal best · ' + history.stats.best + ' reps';
  const badges = reward?.badges ?? [];
  const loading = history.loading && draft.reps > 0;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="sport text-3xl sm:text-4xl">Workout complete</h1>
        <p className="text-xs text-ink-secondary text-right">
          {datePart} · {timePart} IST
        </p>
      </div>
      <section className="relative isolate overflow-hidden rounded-3xl border border-lime-border bg-gradient-to-br from-[#253618] via-[#121a10] to-[#0b0e0c] p-5 sm:p-7">
        <div
          aria-hidden
          className="absolute -right-40 -top-28 size-96 rounded-full -z-10 opacity-60"
          style={{
            background:
              'repeating-radial-gradient(circle, transparent 0 12px, #c6ff3d24 12px 13px)',
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <BrandMark />
          {reward?.level && (
            <span className="text-xs rounded-full px-3 py-1 bg-lime text-canvas font-bold">
              Level up · {reward.level}
            </span>
          )}
        </div>
        <div className="flex items-end justify-between gap-3 my-4">
          <div className="min-w-0">
            <p className="sport text-lime text-[clamp(4rem,20vw,8rem)] leading-none break-all">
              {draft.reps}
            </p>
            <p className="text-xs font-bold uppercase tracking-widest">Valid reps</p>
          </div>
          <div className="text-right pb-0.5">
            <p className="sport text-[clamp(2rem,9vw,4rem)] leading-none">+{xp.toLocaleString()}</p>
            <p className="text-xs font-bold uppercase tracking-widest text-ink-secondary">
              {loading ? 'Rep XP' : 'XP earned'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-lime font-semibold text-sm" role="status">
          <Trophy size={18} />
          {best}
        </div>
        <div className="mt-5 pt-4 border-t border-white/15 flex justify-between text-xs sm:text-sm text-ink-secondary gap-2 flex-wrap">
          <span>{duration} elapsed</span>
          <span>
            {draft.duration
              ? formatRpm(draft.reps, draft.duration) + ' reps/min'
              : 'Pace unavailable'}
          </span>
          <span>+{repXp} rep XP</span>
        </div>
      </section>

      {loading && (
        <p role="status" className="flex items-center gap-2 text-sm text-ink-secondary">
          <Loader2 size={16} className="animate-spin" />
          Checking rewards…
        </p>
      )}
      {reward && draft.reps > 0 && (
        <>
          {history.error && (
            <p className="text-xs text-status-warn">
              Rewards are estimated from available workouts. Sync to confirm.
            </p>
          )}
          {badges.length > 0 && <BadgeReveal badges={badges} />}
          {location.state?.quest && (
            <Card>
              <b>{location.state.quest.name}</b>
              <p>{draft.reps >= location.state.quest.remaining
                ? 'Goal reached! Save to update your campaign.'
                : 'Save your progress and rest whenever you need.'}</p>
              <label className="block text-sm mt-3">How did this set feel?
                <select value={effort} onChange={e => setEffort(e.target.value)}
                  className="ml-2 p-2 rounded-lg bg-surface-raised">
                  <option value="steady">Steady</option>
                  <option value="comfortable">Comfortable</option>
                  <option value="tired">I need rest</option>
                </select>
              </label>
              <p className="text-xs mt-2 text-ink-secondary">Save online to verify movement angles and timing. No video is sent.</p>
            </Card>
          )}
        </>
      )}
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
      {feedback && (
        <p role="alert" className="text-sm text-center text-status-warn">
          {feedback}
        </p>
      )}
      <div className="space-y-3">
        {reward && draft.reps > 0 && !saving && (
          <ShareResult
            result={{
              reps: draft.reps,
              date: datePart,
              duration,
              xp,
              best,
              badges: badges.map((b) => b.name),
            }}
          />
        )}
        {badges.length > 0 && (
          <p className="text-xs text-center text-ink-secondary">
            Save this workout to keep your new badges and titles.
          </p>
        )}
        <Button size="lg" fullWidth disabled={saving} onClick={() => void handleSaveSession()}>
          {saving ? (
            <Loader2 className="h-4.5 w-4.5 animate-spin" />
          ) : (
            <Save className="h-4.5 w-4.5" />
          )}
          {saving ? 'Saving…' : 'Save & Done'}
        </Button>
        {feedback && quest && <Link className="action secondary" to="/campaign">Back to map</Link>}
        {!location.state?.quest && (
          <Link className="flex items-center justify-center gap-2 text-lime py-3" to="/workout">
            <RotateCcw size={16} />
            New Workout
          </Link>
        )}
      </div>
    </div>
  );
}
