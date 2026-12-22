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
      // A cold Heavy download can exceed a minute on mobile data. Terminating
      // the worker mid-download would discard the bytes and restart the fetch.
      const initTimeout = tier === 'heavy' ? 180000 : 60000;
      const timer = setTimeout(
        () => fail(new Error('Tracking timed out. Please retry.')),
        data.type === 'init' ? initTimeout : 15000,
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
function prepareCachedRunner(tier: PoseTier) {
  const controller = new AbortController();
  const ready = cachedTier(tier)
    .then(async (cached) => {
      if (!cached || controller.signal.aborted || !canUseWorker()) return null;
      return workerRunner(cached, controller.signal);
    })
    .catch(() => null);
  return { controller, ready };
}

async function startRunner(tier: PoseTier, signal: AbortSignal): Promise<Runner | null> {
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

// The camera stream has a shorter lifetime than its detector. Keep one detector
// on this workout page, even when the user changes lenses or restarts the camera.
export class WorkoutTracker {
  private job?: ReturnType<typeof prepareCachedRunner>;
  private runner?: Runner;
  private pending?: ReturnType<Runner['detect']>;
  private timer?: ReturnType<typeof setTimeout>;

  prepare(tier: PoseTier) {
    this.dispose();
    this.job = prepareCachedRunner(tier);
    this.releaseSoon();
  }

  releaseSoon() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.dispose(), 60000);
  }

  dispose() {
    clearTimeout(this.timer);
    this.job?.controller.abort();
    this.runner = this.job = this.pending = undefined;
  }

  async acquire(tier: PoseTier, signal: AbortSignal) {
    clearTimeout(this.timer);
    if (this.runner && this.runner.tier !== tier && navigator.onLine) this.dispose();
    if (this.runner) {
      // Drain the previous camera's last frame before reusing its worker.
      await this.pending;
      return signal.aborted ? null : this.runner;
    }
    const job = this.job ?? prepareCachedRunner(tier);
    this.job = job;
    const cancel = () => {
      if (this.job === job) this.dispose();
    };
    signal.addEventListener('abort', cancel, { once: true });
    try {
      const warm = await job.ready;
      if (signal.aborted || job.controller.signal.aborted) return null;
      const selected = navigator.onLine ? tier : ((await cachedTier(tier)) ?? tier);
      if (signal.aborted || job.controller.signal.aborted) return null;
      const runner = warm ?? (await startRunner(selected, job.controller.signal));
      if (!runner || signal.aborted || job.controller.signal.aborted) return null;
      this.runner = {
        tier: runner.tier,
        detect: async (video, time) => {
          const frame = runner.detect(video, time);
          this.pending = frame;
          try {
            return await frame;
          } finally {
            if (this.pending === frame) this.pending = undefined;
          }
        },
      };
      return this.runner;
    } finally {
      signal.removeEventListener('abort', cancel);
    }
  }
}
