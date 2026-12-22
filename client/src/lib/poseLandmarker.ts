import { modelBytes } from './poseAssets';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { lighterTier, type PoseTier } from './posePerformance';

import script from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import binary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import moduleScript from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url';
import moduleBinary from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url';

// Software WebGL can take longer than the frame timeout on larger models.
function hasFastWebGL() {
  try {
    const gl = new OffscreenCanvas(1, 1).getContext('webgl2', {
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// Loaded only on the workout route.
export async function createTracker(
  preferred: PoseTier,
  cancelled: () => boolean,
  useModule = false,
) {
  const override = import.meta.env.VITE_MEDIAPIPE_WASM_URL;
  const vision = override
    ? await FilesetResolver.forVisionTasks(override, useModule)
    : {
        wasmLoaderPath: new URL(useModule ? moduleScript : script, self.location.origin).href,
        wasmBinaryPath: new URL(useModule ? moduleBinary : binary, self.location.origin).href,
      };
  const customModel = import.meta.env.VITE_POSE_MODEL_URL;
  const preferCPU = useModule && (preferred === 'lite' || !hasFastWebGL());
  let tier = preferred;
  while (!cancelled()) {
    let asset;
    try {
      asset = { modelAssetBuffer: await modelBytes(tier) };
    } catch (error) {
      if (customModel || tier === 'lite') throw error;
      tier = lighterTier(tier);
      continue;
    }
    // Keep shader compilation off the rendering path on low-end phones.
    const delegates =
      preferCPU || (tier === 'lite' && useModule)
        ? (['CPU', 'GPU'] as const)
        : (['GPU', 'CPU'] as const);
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
