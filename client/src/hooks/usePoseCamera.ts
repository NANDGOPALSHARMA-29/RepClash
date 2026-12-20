import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createEmptyVisibility,
  drawPoseSkeleton,
  evaluatePoseVisibility,
} from '../lib/poseDrawing';
import { getPoseLandmarker } from '../lib/poseLandmarker';
import type {
  CameraStatus,
  FacingMode,
  LandmarksFrameHandler,
  PoseVisibilitySummary,
} from '../types/pose';

interface UsePoseCameraOptions {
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
      setError(null);
      setStatus('requesting');
      setVisibility(createEmptyVisibility('Requesting camera permission…'));

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera API unavailable. Open REP-CLASH over HTTPS or localhost.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (runId !== activeRunIdRef.current) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        stream.getVideoTracks()[0]?.addEventListener(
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

        const landmarker = await getPoseLandmarker();
        if (runId !== activeRunIdRef.current) return;

        setStatus('ready');
        setVisibility(createEmptyVisibility('Step back into the frame to begin detection.'));
        frameCounterRef.current = { count: 0, windowStart: performance.now() };
        lastUiUpdateRef.current = 0;

        const detectLoop = (now: number) => {
          if (runId !== activeRunIdRef.current) return;

          const currentVideo = videoRef.current;
          const canvas = canvasRef.current;

          if (currentVideo && canvas && currentVideo.readyState >= 2) {
            if (currentVideo.videoWidth > 0 && currentVideo.videoHeight > 0) {
              if (
                canvas.width !== currentVideo.videoWidth ||
                canvas.height !== currentVideo.videoHeight
              ) {
                canvas.width = currentVideo.videoWidth;
                canvas.height = currentVideo.videoHeight;
              }

              if (currentVideo.currentTime !== lastVideoTimeRef.current) {
                lastVideoTimeRef.current = currentVideo.currentTime;

                const result = landmarker.detectForVideo(currentVideo, now);
                const landmarks = result.landmarks[0] ?? null;
                const ctx = canvas.getContext('2d');

                if (ctx) {
                  drawPoseSkeleton(
                    ctx,
                    landmarks,
                    canvas.width,
                    canvas.height,
                    targetFacing === 'user',
                  );
                }

                const summary = evaluatePoseVisibility(landmarks);
                onLandmarksRef.current?.(landmarks, now, summary);

                frameCounterRef.current.count += 1;
                const elapsed = now - frameCounterRef.current.windowStart;
                if (now - lastUiUpdateRef.current >= 220) {
                  lastUiUpdateRef.current = now;
                  setVisibility(summary);
                  if (elapsed >= 500) {
                    setFps(Math.round((frameCounterRef.current.count * 1000) / elapsed));
                    frameCounterRef.current = { count: 0, windowStart: now };
                  }
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(detectLoop);
        };

        rafRef.current = requestAnimationFrame(detectLoop);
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
