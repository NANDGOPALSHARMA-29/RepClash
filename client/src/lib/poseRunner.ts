import { cachedTier } from './poseAssets';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { PoseTier } from './posePerformance';

type Landmarks = NormalizedLandmark[] | null;
export type WorkerRequest =
  { type: 'init'; tier: PoseTier } | { type: 'frame'; frame: ImageBitmap; time: number };
export type WorkerResponse =
  | { type: 'loaded'; tier: PoseTier }
  | { type: 'result'; landmarks: Landmarks }
  | { type: 'error'; message: string };

interface Runner {
  tier: PoseTier;
  detect: (video: HTMLVideoElement, time: number) => Promise<Landmarks>;
}

// The caller awaits each frame before scheduling another. Never queue stale camera frames.
async function workerRunner(tier: PoseTier, signal: AbortSignal): Promise<Runner> {
  const worker = new Worker(new URL('./poseWorker.ts', import.meta.url), { type: 'module' });
  const close = () => worker.terminate();
  signal.addEventListener('abort', close, { once: true });

  function request(data: WorkerRequest): Promise<WorkerResponse> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        if (data.type === 'frame') data.frame.close();
        reject(signal.reason);
        return;
      }
      const abort = () => fail(signal.reason);
      const timer = setTimeout(
        () => fail(new Error('Tracking timed out. Please retry.')),
        data.type === 'init' ? 60000 : 15000,
      );
      function clear() {
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
      }
      function fail(error: unknown) {
        clear();
        reject(error);
      }
      signal.addEventListener('abort', abort, { once: true });
      worker.onerror = (event) => fail(new Error(event.message));
      worker.onmessageerror = () => fail(new Error('Could not read pose result'));
      worker.onmessage = ({ data: response }: MessageEvent<WorkerResponse>) => {
        clear();
        if (response.type === 'error') reject(new Error(response.message));
        else resolve(response);
      };
      try {
        worker.postMessage(data, data.type === 'frame' ? [data.frame] : []);
      } catch (error) {
        if (data.type === 'frame') data.frame.close();
        fail(error);
      }
    });
  }

  try {
    const result = await request({ type: 'init', tier });
    if (result.type !== 'loaded') throw new Error('Unable to initialize tracker');
    return {
      tier: result.tier,
      async detect(video, time) {
        const frame = await createImageBitmap(video);
        const response = await request({ type: 'frame', frame, time });
        if (response.type !== 'result') throw new Error('Invalid tracking result');
        return response.landmarks;
      },
    };
  } catch (error) {
    signal.removeEventListener('abort', close);
    close();
    throw error;
  }
}

function canUseWorker() {
  return (
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap === 'function'
  );
}

// Prepare a fresh worker for returning users, without opening a camera or retaining previous frames.
export function prepareCachedRunner(tier: PoseTier) {
  const controller = new AbortController();
  const ready = cachedTier(tier)
    .then(async (cached) => {
      if (!cached || controller.signal.aborted || !canUseWorker()) return null;
      return workerRunner(cached, controller.signal);
    })
    .catch(() => null);
  return { controller, ready };
}

export async function startRunner(tier: PoseTier, signal: AbortSignal): Promise<Runner | null> {
  if (canUseWorker()) {
    try {
      return await workerRunner(tier, signal);
    } catch (error) {
      if (signal.aborted) return null;
      console.warn('Pose worker unavailable, using local fallback', error);
    }
  }

  const { createTracker } = await import('./poseLandmarker');
  if (signal.aborted) return null;
  const result = await createTracker(tier, () => signal.aborted);
  if (!result) return null;
  if (signal.aborted) {
    result.tracker.close();
    return null;
  }
  signal.addEventListener('abort', () => result.tracker.close(), { once: true });
  return {
    tier: result.tier,
    async detect(video, time) {
      return result.tracker.detectForVideo(video, time).landmarks[0] ?? null;
    },
  };
}
