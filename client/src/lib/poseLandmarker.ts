import { modelBytes } from './poseAssets';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { lighterTier, type PoseTier } from './posePerformance';

const DEFAULT_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';

// Loaded only on the workout route.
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
    let asset;
    try {
      asset = customModel
        ? { modelAssetPath: customModel }
        : { modelAssetBuffer: await modelBytes(tier) };
    } catch (error) {
      if (tier === 'lite') throw error;
      tier = lighterTier(tier);
      continue;
    }
    // Keep shader compilation off the rendering path on low-end phones.
    const delegates =
      tier === 'lite' && useModule ? (['CPU', 'GPU'] as const) : (['GPU', 'CPU'] as const);
    for (const delegate of delegates) {
      if (cancelled()) return null;
      try {
        const tracker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { ...asset, delegate },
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
