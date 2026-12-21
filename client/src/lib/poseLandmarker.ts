import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { lighterTier, type PoseTier } from './posePerformance';

const DEFAULT_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL_ROOT = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker';

// This module is imported only after the workout camera starts.
export async function createTracker(
  preferred: PoseTier,
  cancelled: () => boolean,
  useModule = false,
) {
  const vision = await FilesetResolver.forVisionTasks(
    import.meta.env.VITE_MEDIAPIPE_WASM_URL || DEFAULT_WASM_URL,
    useModule,
  );
  const customModel = import.meta.env.VITE_POSE_MODEL_URL;
  let tier = preferred;
  while (!cancelled()) {
    const name = 'pose_landmarker_' + tier;
    const modelAssetPath = customModel || MODEL_ROOT + '/' + name + '/float16/1/' + name + '.task';
    // Keep shader compilation off the rendering path on low-end phones.
    const delegates =
      tier === 'lite' && useModule ? (['CPU', 'GPU'] as const) : (['GPU', 'CPU'] as const);
    for (const delegate of delegates) {
      if (cancelled()) return null;
      try {
        const tracker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.4,
          minPosePresenceConfidence: 0.4,
          minTrackingConfidence: 0.4,
        });
        if (cancelled()) {
          tracker.close();
          return null;
        }
        return { tracker, tier };
      } catch (error) {
        if (delegate === delegates[1] && (customModel || tier === 'lite')) throw error;
      }
    }
    tier = lighterTier(tier);
  }
  return null;
}
