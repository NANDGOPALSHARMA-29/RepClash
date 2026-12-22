import type { PoseTier } from './posePerformance';

// Keep the old Workbox cache name so existing installs can reuse their downloads.
const CACHE = 'pose-assets-v1';
const ROOT = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker';
export function modelUrl(tier: PoseTier) {
  const name = 'pose_landmarker_' + tier;
  return ROOT + '/' + name + '/float16/1/' + name + '.task';
}

async function read(url: string) {
  try {
    const response = await caches.match(url, { cacheName: CACHE });
    if (response?.ok) return response;
  } catch {
    // Private browsing or storage restrictions must not block a workout.
  }
}

export async function cachedTier(preferred: PoseTier) {
  if (import.meta.env.VITE_POSE_MODEL_URL) return;
  if (await read(modelUrl(preferred))) return preferred;
  if (!navigator.onLine) {
    for (const tier of ['lite', 'full', 'heavy'] as const) {
      if (tier !== preferred && (await read(modelUrl(tier)))) return tier;
    }
  }
}

// Works in a worker, during the first service-worker install and in local development.
export async function modelBytes(tier: PoseTier) {
  const url = modelUrl(tier);
  const cached = await read(url);
  if (cached) {
    try {
      const data = new Uint8Array(await cached.arrayBuffer());
      if (data.length) return data;
    } catch {
      /* Recover from a failed cache read using the network. */
    }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('Pose model download failed. Check your connection and retry.');
  const data = new Uint8Array(await response.arrayBuffer());
  if (!data.length) throw new Error('Empty pose model. Please retry.');
  try {
    const cache = await caches.open(CACHE);
    await cache.put(url, new Response(data));
  } catch {
    /* Keep tracking even when the device storage quota is full. */
  }
  return data;
}
