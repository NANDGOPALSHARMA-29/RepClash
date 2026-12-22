import { useAuth } from '../context/AuthContext';
import { CameraCycles, type Quest } from '../lib/campaign';
import { ghostReps, type RecordSet } from '../lib/playerProgress';
import './workoutScreen.css';
import { useLocation } from 'react-router-dom';
import { useEffectEvent } from 'react';
import athlete from '../assets/pushup.png';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Maximize,
  Minimize,
  Timer,
  ShieldCheck,
  RotateCcw,
  Camera,
  CameraOff,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { usePoseCamera } from '../hooks/usePoseCamera';
import { formatDuration } from '../lib/format';
import { PUSHUP_MESSAGES } from '../lib/pushUpConfig';
import { PushUpDetector, type PushUpSnapshot } from '../lib/pushUpDetector';
import type { LandmarksFrameHandler } from '../types/pose';

type WorkoutRunState = 'idle' | 'active' | 'paused';

const INITIAL_PUSHUP_SNAPSHOT: PushUpSnapshot = {
  reps: 0,
  state: 'WAITING_FOR_PLANK',
  postureValid: false,
  postureArmed: false,
  bodyAngle: null,
  bodyAlignmentAngle: null,
  elbowAngle: null,
  activeArm: 'none',
  visibilityStatus: 'missing',
  landmarkVisibility: 0,
  rejectionReason: PUSHUP_MESSAGES.positionBody,
  message: PUSHUP_MESSAGES.positionBody,
};

function createClientSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function WorkoutPage() {
  const container = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const changed = () => {
      if (!document.fullscreenElement) setExpanded(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('fullscreenchange', changed);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  function shrink() {
    setExpanded(false);
    if (document.fullscreenElement && document.fullscreenElement === container.current) {
      void document.exitFullscreen().catch(() => {});
    }
  }
  function expand() {
    setExpanded(true);
    // CSS viewport mode also works without the element fullscreen API.
    void container.current?.requestFullscreen?.().catch(() => {});
  }
  const navigate = useNavigate();
  const { user } = useAuth();
  const quest: Quest | undefined = useLocation().state?.quest;
  const ghost: RecordSet | undefined = useLocation().state?.ghost;
  const proof = useRef(new CameraCycles());
  const activeMs = useRef(0);
  const segmentStart = useRef(0);
  const detectorRef = useRef<PushUpDetector | null>(null);
  const countingActiveRef = useRef(false);
  const lastUiUpdateRef = useRef(0);
  const lastRepsRef = useRef(0);
  const lastStateRef = useRef<PushUpSnapshot['state']>('WAITING_FOR_PLANK');
  const startedAtRef = useRef<string | null>(null);

  const [runState, setRunState] = useState<WorkoutRunState>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pushUp, setPushUp] = useState<PushUpSnapshot>(INITIAL_PUSHUP_SNAPSHOT);

  const handleLandmarks = useCallback<LandmarksFrameHandler>((landmarks, timestampMs) => {
    if (!countingActiveRef.current || timestampMs < segmentStart.current) return;
    if (!detectorRef.current) {
      detectorRef.current = new PushUpDetector();
    }

    // Always route through PushUpDetector so posture gate runs on every frame.
    const snap = detectorRef.current.update(landmarks, timestampMs);
    if (quest) proof.current.observe(snap, activeMs.current + timestampMs - segmentStart.current);
    const keyChanged = snap.reps !== lastRepsRef.current || snap.state !== lastStateRef.current;

    if (keyChanged || timestampMs - lastUiUpdateRef.current >= 140) {
      lastUiUpdateRef.current = timestampMs;
      lastRepsRef.current = snap.reps;
      lastStateRef.current = snap.state;
      // Pose coordinates change every frame. Only repaint the React overlay
      // when the counter, status or instructions actually change.
      setPushUp(prev =>
        prev.reps === snap.reps && prev.postureValid === snap.postureValid &&
        prev.postureArmed === snap.postureArmed && prev.message === snap.message ? prev : snap,
      );
    }
  }, [quest]);

  const {
    videoRef,
    canvasRef,
    status,
    error,
    facingMode,
    visibility,
    startCamera,
    stopCamera,
    switchCamera,
  } = usePoseCamera({
    paused: runState === 'paused',
    onLandmarks: handleLandmarks,
    onInterrupted: () => {
      if (countingActiveRef.current) handlePause();
    },
  });

  // Only a deliberate campaign launch should open the camera automatically.
  const launchCamera = useEffectEvent(() => { void startCamera(); });
  useEffect(() => {
    if (!quest) return;
    const launch = window.setTimeout(launchCamera, 0);
    return () => window.clearTimeout(launch);
  }, [quest]);

  const handleStartOrResume = () => {
    if (!detectorRef.current) {
      detectorRef.current = new PushUpDetector();
    }
    if (!startedAtRef.current) {
      startedAtRef.current = new Date().toISOString();
    }
    segmentStart.current = performance.now();
    countingActiveRef.current = true;
    setRunState('active');
    setPushUp((prev) => ({ ...prev, message: PUSHUP_MESSAGES.positionBody }));
  };

  const handlePause = () => {
    if (!countingActiveRef.current || !detectorRef.current) return;
    activeMs.current += performance.now() - segmentStart.current;
    countingActiveRef.current = false;
    // Never join a descent from one camera segment to a later ascent.
    const snapshot = detectorRef.current.pause();
    proof.current.observe(snapshot, activeMs.current);
    setRunState('paused');
    setPushUp(snapshot);
  };

  const handleEndWorkout = () => {
    countingActiveRef.current = false;
    const finalReps = detectorRef.current?.getSnapshot().reps ?? pushUp.reps;
    const completedAt = new Date().toISOString();
    const startedAt = startedAtRef.current ?? completedAt;
    const seconds = Math.floor(
      (activeMs.current + (runState === 'active' ? performance.now() - segmentStart.current : 0)) /
        1000,
    );
    const duration = ghost ? Math.min(ghost.duration, seconds) : seconds;

    stopCamera();
    setRunState('idle');

    navigate('/workout/summary', {
      state: {
        quest,
        cycles: quest ? proof.current.cycles : undefined,
        ghost,
        draftSession: {
          ownerId: user?.id,
          clientSessionId: createClientSessionId(),
          cameraCounted: finalReps > 0,
          ghostTarget: ghost,
          reps: finalReps,
          duration,
          startedAt,
          completedAt,
        },
      },
    });
  };

  const tick = useEffectEvent(() => {
    const seconds = Math.floor(
      (activeMs.current + performance.now() - segmentStart.current) / 1000,
    );
    if ((quest && pushUp.reps >= quest.remaining) || (ghost && seconds >= ghost.duration)) {
      handleEndWorkout();
      return;
    }
    setElapsedSeconds(seconds);
  });
  useEffect(() => {
    if (runState !== 'active') return;
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [runState]);
  const rival = ghost ? ghostReps(ghost, elapsedSeconds) : 0;
  const lead = pushUp.reps - rival;
  const ready = status === 'ready';
  const loading = status === 'requesting' || status === 'loading-model' || status === 'warming-up';
  const active = runState === 'active';
  const paused = runState === 'paused';
  const tracking = active && pushUp.postureValid && pushUp.postureArmed;
  const feedback = paused
    ? 'Workout paused'
    : !active
      ? visibility.guidance.startsWith(PUSHUP_MESSAGES.positionBody)
        ? 'Turn sideways and move your whole body into the frame.'
        : visibility.guidance
      : pushUp.message === PUSHUP_MESSAGES.positionBody
        ? 'Get into push-up position. Keep your whole body in view.'
        : pushUp.message;
  const cameraTitle = error?.includes('denied')
    ? 'Camera permission denied'
    : error?.match(/unavailable|No camera|in use/)
      ? 'Camera unavailable'
      : 'Couldn’t start tracking';
  return (
    <div
      ref={container}
      data-expanded={expanded}
      data-live={ready || loading}
      className="workout-screen flex flex-col gap-3 h-[calc(100svh-11rem)] lg:h-[calc(100svh-4rem)] min-h-[370px]"
    >
      {quest && (
        <div className="workout-ghost flex justify-between rounded-xl bg-lime-dim p-2 text-sm font-bold">
          <span>{quest.name}</span>
          <span className="text-lime">{pushUp.reps} / {quest.remaining} reps</span>
        </div>
      )}
      {ghost && (
        <div className="workout-ghost flex justify-between items-center px-3 py-2 rounded-xl bg-lime-dim text-xs sm:text-base font-bold tabular-nums">
          <span>
            Ghost {rival}/{ghost.reps}
          </span>
          <span className="text-lime">
            {lead === 0 ? 'Even' : Math.abs(lead) + (lead > 0 ? ' ahead' : ' behind')}
          </span>
          <span>{formatDuration(ghost.duration - elapsedSeconds)} left</span>
        </div>
      )}
      <div className="workout-preview relative flex-1 min-h-0 overflow-hidden rounded-2xl border border-line bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={[
            'absolute inset-0 h-full w-full object-contain',
            facingMode === 'user' ? '-scale-x-100' : '',
            ready || status === 'warming-up' || status === 'loading-model' ? '' : 'opacity-0',
          ].join(' ')}
        />
        <canvas
          ref={canvasRef}
          hidden={paused}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
        {status === 'idle' && (
          <div className="absolute inset-0 bg-surface overflow-y-auto flex">
            <div className="m-auto p-5 text-center max-w-xl">
              <img
                src={athlete}
                alt="Full body visible from the side"
                className="setup-photo mx-auto w-full max-h-[27svh] object-cover rounded-xl mb-4"
              />
              <h1 className="sport text-4xl sm:text-5xl">Set up your camera</h1>
              <p className="text-ink-secondary text-sm leading-relaxed mt-3">
                Turn your phone sideways for 16:9 framing. Prop your device near floor level, facing
                your side at 90°. Move back until your head, hands and feet fit in the frame. Use
                good lighting.
              </p>
              <p className="text-ink-secondary text-sm mt-2">
                Allow camera access, press Start and hold a straight plank. First setup requires an
                internet connection.
              </p>
              <Button size="lg" className="mt-5" onClick={() => void startCamera()}>
                <Camera size={19} />
                Enable Camera
              </Button>
            </div>
          </div>
        )}
        {loading && (
          <div className={'absolute inset-x-0 flex items-center justify-center text-center p-3 gap-3 ' +
            (status === 'requesting' ? 'inset-y-0 flex-col bg-canvas' : 'bottom-0 bg-black/70 text-sm')}>
            <Loader2 className="animate-spin text-lime" size={32} />
            <p role="status">
              {status === 'requesting'
                ? 'Allow camera access in your browser…'
                : status === 'warming-up'
                  ? 'Preparing the first camera frame…'
                  : 'Camera connected. Loading pose tracking…'}
            </p>
            <Button
              variant="secondary"
              onClick={() => {
                shrink();
                stopCamera();
              }}
            >
              Cancel
            </Button>
          </div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-5 bg-surface text-center">
            <AlertTriangle className="text-status-danger" size={36} />
            <h1 className="sport text-3xl">{cameraTitle}</h1>
            <p role="alert" className="text-sm text-ink-secondary max-w-md">
              {error}{' '}
              {!navigator.onLine
                ? 'Reconnect to finish setup.'
                : 'Check your camera and connection, then try again.'}
            </p>
            <Button onClick={() => void startCamera()}>Try again</Button>
            {expanded && <button onClick={shrink}>Exit full screen</button>}
          </div>
        )}
        {ready && (
          <>
            <div className="workout-toolbar absolute inset-x-0 top-0 flex items-center justify-between gap-1 p-2 sm:p-5 bg-gradient-to-b from-black/85 to-transparent">
              <Badge tone={paused ? 'neutral' : tracking ? 'lime' : !active ? 'ok' : 'warn'}>
                {paused
                  ? 'Paused'
                  : !active
                    ? 'Camera ready'
                    : tracking
                      ? 'Tracking'
                      : pushUp.postureValid
                        ? 'Hold plank'
                        : 'Check position'}
              </Badge>
              <span className="flex gap-1.5 items-center tabular-nums font-semibold">
                <Timer size={17} />
                {formatDuration(elapsedSeconds)}
              </span>
              <div className="flex">
                <button
                  className="size-11 grid place-items-center"
                  aria-label={expanded ? 'Exit full screen' : 'Full screen'}
                  onClick={expanded ? shrink : expand}
                >
                  {expanded ? <Minimize size={19} /> : <Maximize size={19} />}
                </button>
                <button
                  className="size-11 grid place-items-center"
                  aria-label="Flip camera"
                  onClick={() => {
                    if (active) handlePause();
                    void switchCamera();
                  }}
                >
                  <RefreshCw size={19} />
                </button>
                <button
                  className="size-11 grid place-items-center"
                  aria-label="Stop camera"
                  onClick={() => {
                    if (active) handlePause();
                    shrink();
                    stopCamera();
                  }}
                >
                  <CameraOff size={19} />
                </button>
              </div>
            </div>
            {!tracking && !paused && (
              <p className="workout-rotate-hint absolute inset-x-0 top-14 text-center pointer-events-none">
                <span className="rounded-full bg-black/75 px-3 py-1.5 text-xs font-semibold">
                  Turn phone sideways for 16:9
                </span>
              </p>
            )}
            <div className="workout-reps absolute left-4 sm:left-8 bottom-20 drop-shadow-[0_2px_5px_black]">
              <b
                key={pushUp.reps}
                className="metric inline-block sport text-[clamp(5rem,14svh,10rem)] text-lime leading-none"
              >
                {pushUp.reps}
              </b>{' '}
              <span className="uppercase font-bold tracking-widest">Reps</span>
            </div>
            <div
              role="status"
              className={
                'workout-feedback absolute bottom-2 inset-x-2 rounded-xl bg-canvas/90 p-3 text-center text-sm sm:text-base font-semibold ' +
                (tracking ? 'text-lime' : active ? 'text-status-warn' : 'text-ink')
              }
            >
              {feedback}
            </div>
          </>
        )}
      </div>
      <p className="workout-privacy flex justify-center items-center text-xs text-ink-secondary gap-2">
        <ShieldCheck size={16} className="text-lime" />
        On-device tracking · Video is never uploaded
      </p>
      {(ready || paused) && (
        <div className="workout-controls flex gap-2 shrink-0">
          {active ? (
            <Button fullWidth size="lg" variant="secondary" onClick={handlePause}>
              <Pause size={18} />
              Pause
            </Button>
          ) : (
            <Button fullWidth size="lg" disabled={!ready} onClick={handleStartOrResume}>
              <Play size={18} />
              {paused ? 'Resume' : 'Start'}
            </Button>
          )}
          {runState !== 'idle' && (
            <>
              <Button fullWidth size="lg" variant="danger" onClick={handleEndWorkout}>
                <Square size={16} />
                End
              </Button>
              <Button
                variant="secondary"
                aria-label="Reset workout"
                title="Reset workout"
                className="shrink-0 size-13! px-0!"
                onClick={() => {
                  if (!window.confirm('Reset your reps and timer?')) return;
                  countingActiveRef.current = false;
                  detectorRef.current?.reset();
                  proof.current = new CameraCycles();
                  lastRepsRef.current = 0;
                  lastStateRef.current = 'WAITING_FOR_PLANK';
                  activeMs.current = 0;
                  startedAtRef.current = null;
                  setRunState('idle');
                  setElapsedSeconds(0);
                  setPushUp(INITIAL_PUSHUP_SNAPSHOT);
                }}
              >
                <RotateCcw size={19} />
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
