import { profiles, type PoseTier } from './posePerformance';
import type { FacingMode } from '../types/pose';

export function cameraConstraints(
  tier: PoseTier,
  facing: FacingMode,
  phone: boolean,
  portrait: boolean,
): MediaTrackConstraints {
  const profile = profiles[tier];
  // Prefer more of the sensor on phones while keeping the adaptive pixel budget.
  const long = phone ? Math.round((profile.width * 7) / 8) : profile.width;
  const short = phone ? Math.round((long * 3) / 4) : profile.height;
  const vertical = phone && portrait;
  return {
    facingMode: { ideal: facing },
    width: { ideal: vertical ? short : long },
    height: { ideal: vertical ? long : short },
    ...(phone ? { aspectRatio: { ideal: vertical ? 3 / 4 : 4 / 3 } } : {}),
    frameRate: { ideal: tier === 'lite' ? 20 : 30 },
  };
}

export async function setWidestZoom(track: MediaStreamTrack) {
  try {
    const capabilities = track.getCapabilities?.() as
      (MediaTrackCapabilities & { zoom?: { min: number } }) | undefined;
    const min = capabilities?.zoom?.min;
    const current = (track.getSettings() as MediaTrackSettings & { zoom?: number }).zoom ?? 1;
    if (typeof min === 'number' && min > 0 && min < current) {
      const zoom = { zoom: min } as MediaTrackConstraintSet;
      await track.applyConstraints({ ...track.getConstraints(), advanced: [zoom] });
    }
  } catch {
    // Some cameras report zoom support but reject changes. Keep the original stream.
  }
}
