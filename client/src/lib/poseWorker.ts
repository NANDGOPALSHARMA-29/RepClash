import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { createTracker } from './poseLandmarker';
import type { WorkerRequest, WorkerResponse } from './poseRunner';

let tracker: PoseLandmarker | undefined;

function send(response: WorkerResponse) {
  self.postMessage(response);
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    if (data.type === 'init') {
      // The parent terminates this worker immediately when the workout is closed.
      const result = await createTracker(data.tier, () => false, true);
      if (!result) throw new Error('Tracker initialization cancelled');
      tracker = result.tracker;
      send({ type: 'loaded', tier: result.tier });
    } else {
      if (!tracker) throw new Error('Tracker is unavailable');
      const landmarks = tracker.detectForVideo(data.frame, data.time).landmarks[0] ?? null;
      send({ type: 'result', landmarks });
    }
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : 'Tracking failed' });
  } finally {
    if (data.type === 'frame') data.frame.close();
  }
};
