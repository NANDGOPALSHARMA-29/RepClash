import { prepareCachedRunner, startRunner } from '../lib/poseRunner';
import { cameraConstraints, setWidestZoom } from '../lib/cameraFraming';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createEmptyVisibility,
  drawPoseSkeleton,
  evaluatePoseVisibility,
} from '../lib/poseDrawing';
import {
  chooseTier,
  lighterTier,
  PosePacer,
  profiles,
  type PoseTier,
} from '../lib/posePerformance';
import type {
  CameraStatus,
  FacingMode,
  LandmarksFrameHandler,
  PoseVisibilitySummary,
} from '../types/pose';

// Keep a slow device on a lighter model for subsequent sets in this tab.
let sessionTier: PoseTier | undefined;
let lastLoadedTier: PoseTier | undefined;

interface UsePoseCameraOptions {
  paused?: boolean;
  onInterrupted?: () => void;
  onLandmarks?: LandmarksFrameHandler;
}

function getCameraErrorMessage(err: unknown): string {
  if (!navigator.mediaDevices?.getUserMedia) {
    return 'Camera API unavailable. Open REP-CLASH over HTTPS or localhost.';
  }
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'Camera permission denied. Allow camera access in your browser settings and retry.';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'No camera detected on this device.';
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return 'Camera is currently in use by another app or tab.';
    }
    if (err.name === 'OverconstrainedError') {
      return 'Requested camera lens is unavailable on this device.';
    }
  }
  return err instanceof Error ? err.message : 'Unable to start camera or pose detector.';
}

export function usePoseCamera(options: UsePoseCameraOptions = {}) {
  const trackerRef = useRef<AbortController | null>(null);
  const prepared = useRef<ReturnType<typeof prepareCachedRunner> | null>(null);
  useEffect(() => {
    const job = prepareCachedRunner(sessionTier ?? chooseTier(navigator));
    prepared.current = job;
    const release = () => {
      if (prepared.current === job) {
        prepared.current = null;
        job.controller.abort();
      }
    };
    const timer = window.setTimeout(release, 60000);
    return () => {
      window.clearTimeout(timer);
      release();
    };
  }, []);
  const paused = useRef(options.paused);
  useEffect(() => {
    paused.current = options.paused;
  }, [options.paused]);
  const interrupted = useRef(options.onInterrupted);
  useEffect(() => {
    interrupted.current = options.onInterrupted;
  }, [options.onInterrupted]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastUiUpdateRef = useRef<number>(0);
  const frameCounterRef = useRef<{ count: number; windowStart: number }>({
    count: 0,
    windowStart: 0,
  });
  const onLandmarksRef = useRef<LandmarksFrameHandler | undefined>(options.onLandmarks);
  const activeRunIdRef = useRef<number>(0);

  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>('user');
  const [fps, setFps] = useState<number>(0);
  const [visibility, setVisibility] = useState<PoseVisibilitySummary>(() =>
    createEmptyVisibility(),
  );

  useEffect(() => {
    onLandmarksRef.current = options.onLandmarks;
  }, [options.onLandmarks]);

  const stopTracks = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.srcObject = null;
    }
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    trackerRef.current?.abort();
    trackerRef.current = null;
    lastVideoTimeRef.current = -1;
  }, []);

  const stopCamera = useCallback(() => {
    activeRunIdRef.current += 1;
    stopTracks();
    setStatus('idle');
    setError(null);
    setFps(0);
    setVisibility(createEmptyVisibility());
  }, [stopTracks]);

  const startCamera = useCallback(
    async (requestedFacing?: FacingMode) => {
      const targetFacing = requestedFacing ?? facingMode;
      const runId = ++activeRunIdRef.current;

      stopTracks();
      const job = prepared.current;
      prepared.current = null;
      const controller = job?.controller ?? new AbortController();
      trackerRef.current = controller;
      setError(null);
      setStatus('requesting');
      setVisibility(createEmptyVisibility('Requesting camera permission…'));

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera API unavailable. Open REP-CLASH over HTTPS or localhost.');
        }

        const tier = sessionTier ?? chooseTier(navigator);
        const phone = window.matchMedia('(pointer: coarse)').matches;
        const orientation = window.matchMedia('(orientation: portrait)');
        const portrait = orientation.matches;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: cameraConstraints(tier, targetFacing, phone, portrait),
          audio: false,
        });

        if (runId !== activeRunIdRef.current) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        if (phone && track) {
          const reframe = async () => {
            try {
              await track.applyConstraints(
                cameraConstraints(tier, targetFacing, true, orientation.matches),
              );
              if (!controller.signal.aborted) await setWidestZoom(track);
            } catch {
              // Keep the native feed on phones that cannot reconfigure a running track.
            }
          };
          orientation.addEventListener?.('change', reframe, { signal: controller.signal });
          if (portrait !== orientation.matches) void reframe();
          else void setWidestZoom(track);
        }
        track?.addEventListener(
          'ended',
          () => {
            if (runId !== activeRunIdRef.current) return;
            activeRunIdRef.current++;
            stopTracks();
            interrupted.current?.();
            setError('The camera disconnected. Reconnect it to continue.');
            setStatus('error');
          },
          { once: true },
        );
        const video = videoRef.current;
        if (!video) {
          throw new Error('Video preview element not mounted.');
        }

        video.srcObject = stream;
        await video.play();

        if (runId !== activeRunIdRef.current) return;

        setFacingMode(targetFacing);
        setStatus('loading-model');
        setVisibility(createEmptyVisibility('Loading MediaPipe Pose Landmarker…'));

        const cancelled = () => runId !== activeRunIdRef.current;

        // Paint the loader before starting native initialization on fallback browsers.
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        if (cancelled()) return;
        // A slower tier recommended for the next set may not be cached yet.
        const modelTier = navigator.onLine ? tier : (lastLoadedTier ?? tier);
        const warm = await job?.ready;
        if (cancelled()) return;
        const runner = warm ?? (await startRunner(modelTier, controller.signal));
        if (!runner || cancelled()) return;
        const loadedTier = runner.tier;
        lastLoadedTier = loadedTier;
        const effectiveTier = profiles[loadedTier].fps < profiles[tier].fps ? loadedTier : tier;
        sessionTier = effectiveTier;
        const pacer = new PosePacer(effectiveTier);

        setStatus('warming-up');
        let warmingUp = true;
        const timeout = window.setTimeout(
          () => fail(new Error('No camera frame received. Please retry.')),
          20000,
        );
        controller.signal.addEventListener('abort', () => window.clearTimeout(timeout), {
          once: true,
        });

        function fail(error: unknown) {
          if (cancelled()) return;
          activeRunIdRef.current++;
          stopTracks();
          interrupted.current?.();
          setError(getCameraErrorMessage(error));
          setStatus('error');
        }

        async function detectLoop(now: number) {
          if (cancelled()) return;
          const currentVideo = videoRef.current;
          const canvas = canvasRef.current;
          if (
            currentVideo &&
            canvas &&
            currentVideo.readyState >= 2 &&
            currentVideo.videoWidth &&
            currentVideo.videoHeight &&
            !document.hidden &&
            (warmingUp || !paused.current) &&
            currentVideo.currentTime !== lastVideoTimeRef.current &&
            pacer.shouldProcess(now)
          ) {
            lastVideoTimeRef.current = currentVideo.currentTime;
            const started = performance.now();
            const { videoWidth, videoHeight } = currentVideo;
            const landmarks = await runner!.detect(currentVideo, started);
            if (cancelled()) return;
            // Do not draw coordinates from a pre-rotation frame onto the new aspect ratio.
            if (videoWidth !== currentVideo.videoWidth || videoHeight !== currentVideo.videoHeight) {
              canvas.width = currentVideo.videoWidth;
              canvas.height = currentVideo.videoHeight;
              rafRef.current = requestAnimationFrame(schedule);
              return;
            }
            if (
              canvas.width !== currentVideo.videoWidth ||
              canvas.height !== currentVideo.videoHeight
            ) {
              canvas.width = currentVideo.videoWidth;
              canvas.height = currentVideo.videoHeight;
            }
            const ctx = canvas.getContext('2d');
            if (ctx)
              drawPoseSkeleton(
                ctx,
                landmarks,
                canvas.width,
                canvas.height,
                targetFacing === 'user',
              );
            const summary = evaluatePoseVisibility(landmarks);
            const finished = performance.now();
            if (warmingUp) {
              // Warm-up never contributes a rep or skews the adaptive frame budget.
              warmingUp = false;
              window.clearTimeout(timeout);
              frameCounterRef.current = { count: 0, windowStart: finished };
              lastUiUpdateRef.current = finished;
              setVisibility(summary);
              setStatus('ready');
            } else if (!paused.current) {
              onLandmarksRef.current?.(landmarks, started, summary);
              if (pacer.record(finished - started)) sessionTier = lighterTier(effectiveTier);
              frameCounterRef.current.count++;
              const elapsed = finished - frameCounterRef.current.windowStart;
              if (finished - lastUiUpdateRef.current >= 220) {
                lastUiUpdateRef.current = finished;
                setVisibility(summary);
                if (elapsed >= 500) {
                  setFps(Math.round((frameCounterRef.current.count * 1000) / elapsed));
                  frameCounterRef.current = { count: 0, windowStart: finished };
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(schedule);
        }
        function schedule(now: number) {
          void detectLoop(now).catch(fail);
        }
        rafRef.current = requestAnimationFrame(schedule);
      } catch (err) {
        if (runId !== activeRunIdRef.current) return;
        stopTracks();
        setError(getCameraErrorMessage(err));
        setStatus('error');
        setVisibility(createEmptyVisibility('Camera unavailable.'));
      }
    },
    [facingMode, stopTracks],
  );

  const switchCamera = useCallback(async () => {
    const nextFacing: FacingMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (status === 'ready' || status === 'loading-model' || status === 'requesting') {
      await startCamera(nextFacing);
    }
  }, [facingMode, startCamera, status]);

  useEffect(() => {
    return () => {
      activeRunIdRef.current += 1;
      stopTracks();
    };
  }, [stopTracks]);

  return {
    videoRef,
    canvasRef,
    status,
    error,
    facingMode,
    fps,
    visibility,
    startCamera,
    stopCamera,
    switchCamera,
  };
}
