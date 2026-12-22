import type { PoseTier } from './posePerformance';

// Keep the old Workbox cache name so existing installs can reuse their downloads.
const CACHE = 'pose-assets-v1';
const ROOT = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker';
export function modelUrl(tier: PoseTier) {
  const custom = import.meta.env.VITE_POSE_MODEL_URL;
  if (custom) return new URL(custom, self.location.origin).href;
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
  // Recheck storage under the lock if two workout tabs start on a fresh device.
  let acquired = false;
  try {
    if (navigator.locks?.request) {
      return await navigator.locks.request('rep-clash:pose-download:' + url, () => {
        acquired = true;
        return readOrDownload(url);
      });
    }
  } catch (error) {
    // Restricted browsers may deny locks. Do not retry a failed download here.
    if (acquired) throw error;
  }
  return readOrDownload(url);
}

async function readOrDownload(url: string) {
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
  if (response.status !== 200 || response.headers.get('content-type')?.includes('text/html'))
    throw new Error('Pose model download failed. Check your connection and retry.');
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
