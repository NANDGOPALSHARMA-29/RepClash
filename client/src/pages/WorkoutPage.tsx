import { useCallback, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { usePoseCamera } from '../hooks/usePoseCamera';
import { PUSHUP_MESSAGES } from '../lib/pushUpConfig';
import { PushUpDetector, type PushUpSnapshot } from '../lib/pushUpDetector';
import type { LandmarksFrameHandler } from '../types/pose';

const INITIAL_PUSHUP_SNAPSHOT: PushUpSnapshot = {
  reps: 0,
  state: 'WAITING_FOR_UP',
  leftElbowAngle: null,
  rightElbowAngle: null,
  activeElbowAngle: null,
  activeArm: 'none',
  bodyAlignmentAngle: null,
  alignmentStatus: 'unknown',
  landmarkVisibility: 0,
  rejectionReason: null,
  message: PUSHUP_MESSAGES.positionBody,
};

export function WorkoutPage() {
  const detectorRef = useRef<PushUpDetector | null>(null);
  const countingActiveRef = useRef(false);
  const lastUiUpdateRef = useRef(0);
  const lastRepsRef = useRef(0);
  const lastStateRef = useRef<PushUpSnapshot['state']>('WAITING_FOR_UP');

  const [countingActive, setCountingActive] = useState(false);
  const [pushUp, setPushUp] = useState<PushUpSnapshot>(INITIAL_PUSHUP_SNAPSHOT);

  const handleLandmarks = useCallback<LandmarksFrameHandler>((landmarks, timestampMs, vis) => {
    if (!countingActiveRef.current) return;
    if (!detectorRef.current) {
      detectorRef.current = new PushUpDetector();
    }

    // Enforce side-view only before running detection.
    if (!vis.readyForTracking) {
      if (timestampMs - lastUiUpdateRef.current >= 160) {
        lastUiUpdateRef.current = timestampMs;
        setPushUp((prev) => ({
          ...prev,
          activeArm: 'none',
          rejectionReason: vis.guidance,
          message: vis.guidance,
        }));
      }
      return;
    }

    const snap = detectorRef.current.update(landmarks, timestampMs);
    const keyChanged =
      snap.reps !== lastRepsRef.current || snap.state !== lastStateRef.current;

    if (keyChanged || timestampMs - lastUiUpdateRef.current >= 160) {
      lastUiUpdateRef.current = timestampMs;
      lastRepsRef.current = snap.reps;
      lastStateRef.current = snap.state;
      setPushUp(snap);
    }
  }, []);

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
  } = usePoseCamera({ onLandmarks: handleLandmarks });

  const isActive = status === 'ready' || status === 'loading-model' || status === 'requesting';

  const handleStartCounting = () => {
    if (!detectorRef.current) {
      detectorRef.current = new PushUpDetector();
    }
    countingActiveRef.current = true;
    setCountingActive(true);
    setPushUp((prev) => ({ ...prev, message: PUSHUP_MESSAGES.extendArms }));
  };

  const handlePauseCounting = () => {
    countingActiveRef.current = false;
    setCountingActive(false);
    setPushUp((prev) => ({ ...prev, message: 'Paused' }));
  };

  const handleResetCounter = () => {
    detectorRef.current?.reset();
    lastRepsRef.current = 0;
    lastStateRef.current = 'WAITING_FOR_UP';
    setPushUp(INITIAL_PUSHUP_SNAPSHOT);
  };

  const handleStopCamera = () => {
    countingActiveRef.current = false;
    setCountingActive(false);
    stopCamera();
  };

  const statusTone =
    status === 'error'
      ? 'danger'
      : status === 'ready' && visibility.readyForTracking
        ? 'ok'
        : status === 'idle'
          ? 'neutral'
          : 'warn';

  const statusLabel =
    status === 'requesting'
      ? 'Camera…'
      : status === 'loading-model'
        ? 'Loading AI…'
        : status === 'error'
          ? 'Error'
          : status === 'ready'
            ? visibility.readyForTracking
              ? 'Side Locked'
              : visibility.guidance
            : 'Side View';

  const messageTone =
    countingActive && pushUp.state === 'REP_COMPLETED'
      ? 'text-lime'
      : countingActive && pushUp.alignmentStatus === 'invalid'
        ? 'text-status-danger'
        : countingActive && pushUp.alignmentStatus === 'warning'
          ? 'text-status-warn'
          : 'text-ink';

  return (
    <div className="flex flex-col gap-3 h-[calc(100svh-9.75rem)] lg:h-[calc(100svh-4rem)] min-h-[420px]">
      {/* Camera Viewport — fills available screen with zero scrolling */}
      <div className="relative flex-1 min-h-0 overflow-hidden rounded-2xl border border-line bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={[
            'absolute inset-0 h-full w-full object-cover',
            facingMode === 'user' ? '-scale-x-100' : '',
            status === 'ready' || status === 'loading-model' ? 'opacity-100' : 'opacity-0',
          ].join(' ')}
        />

        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          aria-hidden="true"
        />

        {/* Top HUD: Status + Camera Controls */}
        <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
          <span className="rounded-full bg-canvas/85 backdrop-blur-md">
            <Badge tone={statusTone}>{statusLabel}</Badge>
          </span>

          {isActive ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void switchCamera()}
                aria-label="Flip camera"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas/85 border border-line text-ink hover:border-lime cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleStopCamera}
                aria-label="Stop camera"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-canvas/85 border border-status-danger/40 text-status-danger cursor-pointer"
              >
                <CameraOff className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Big Rep Counter Overlay */}
        {status === 'ready' ? (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-10 text-center">
            <div className="font-display text-7xl sm:text-8xl font-extrabold leading-none text-lime drop-shadow-[0_2px_16px_rgba(0,0,0,0.85)] tabular-nums">
              {pushUp.reps}
            </div>
            <div className="mt-1 inline-block rounded-full bg-canvas/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-ink-secondary">
              {pushUp.state}
            </div>
          </div>
        ) : null}

        {/* Idle Overlay */}
        {status === 'idle' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-surface">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-dim border border-lime-border text-lime">
              <Camera className="h-7 w-7" />
            </span>
            <p className="mt-4 font-display text-3xl font-extrabold uppercase tracking-wide text-ink">
              Side View (~90°)
            </p>
            <Button size="lg" className="mt-5" onClick={() => void startCamera()}>
              <Camera className="h-4.5 w-4.5" />
              Enable Camera
            </Button>
          </div>
        ) : null}

        {/* Loading Overlay */}
        {status === 'requesting' || status === 'loading-model' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-canvas/80 backdrop-blur-sm z-10">
            <Loader2 className="h-9 w-9 animate-spin text-lime" />
            <p className="mt-3 text-sm font-medium text-ink">{visibility.guidance}</p>
          </div>
        ) : null}

        {/* Error Overlay */}
        {status === 'error' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-surface z-10">
            <AlertTriangle className="h-9 w-9 text-status-danger" />
            <p className="mt-3 max-w-xs text-sm text-ink-secondary">{error}</p>
            <Button size="md" className="mt-4" onClick={() => void startCamera()}>
              Retry
            </Button>
          </div>
        ) : null}

        {/* Bottom Coaching + Minimal Angle Line */}
        {status === 'ready' ? (
          <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-2 rounded-xl bg-canvas/85 backdrop-blur-md border border-line px-3 py-2">
            <span className={`text-xs sm:text-sm font-semibold truncate ${messageTone}`}>
              {countingActive ? pushUp.message : visibility.guidance}
            </span>
            <span className="text-[11px] font-medium text-ink-muted tabular-nums shrink-0">
              E {pushUp.activeElbowAngle ?? '—'}° · B {pushUp.bodyAlignmentAngle ?? '—'}°
            </span>
          </div>
        ) : null}
      </div>

      {/* Single Compact Action Row */}
      <div className="grid grid-cols-3 gap-2.5 shrink-0">
        <Button
          size="lg"
          disabled={status !== 'ready' || countingActive}
          onClick={handleStartCounting}
        >
          <Play className="h-4.5 w-4.5" />
          Start
        </Button>
        <Button
          variant="secondary"
          size="lg"
          disabled={!countingActive}
          onClick={handlePauseCounting}
        >
          <Pause className="h-4.5 w-4.5" />
          Pause
        </Button>
        <Button variant="secondary" size="lg" onClick={handleResetCounter}>
          <RotateCcw className="h-4.5 w-4.5" />
          Reset
        </Button>
      </div>
    </div>
  );
}
