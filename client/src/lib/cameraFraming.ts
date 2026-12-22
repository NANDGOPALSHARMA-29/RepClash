import { profiles, type PoseTier } from './posePerformance';
import type { FacingMode } from '../types/pose';

export function cameraConstraints(
  tier: PoseTier,
  facing: FacingMode,
  phone: boolean,
  portrait: boolean,
): MediaTrackConstraints {
  const profile = profiles[tier];
  // The landscape profiles are native 16:9 sizes. In portrait, 9:16 can
  // crop the sides of a 4:3 sensor, hiding the athlete's hands or feet.
  const vertical = phone && portrait;
  const portraitHeight = Math.round((profile.width * 7) / 8);
  return {
    facingMode: { ideal: facing },
    width: { ideal: vertical ? Math.round((portraitHeight * 3) / 4) : profile.width },
    height: { ideal: vertical ? portraitHeight : profile.height },
    ...(phone ? {
      aspectRatio: { ideal: vertical ? 3 / 4 : 16 / 9 },
      resizeMode: { ideal: 'none' },
    } : {}),
    frameRate: { ideal: tier === 'lite' ? 20 : 30 },
  };
}

export async function setWidestZoom(track: MediaStreamTrack) {
  try {
    const capabilities = track.getCapabilities?.() as
      (MediaTrackCapabilities & { zoom?: { min: number } }) | undefined;
    const min = capabilities?.zoom?.min;
    const current = (track.getSettings() as MediaTrackSettings & { zoom?: number }).zoom ?? 1;
    if (typeof min === 'number' && min >= 0 && min < current) {
      const zoom = { zoom: min } as MediaTrackConstraintSet;
      await track.applyConstraints({ ...track.getConstraints(), advanced: [zoom] });
    }
  } catch {
    // Some cameras report zoom support but reject changes. Keep the original stream.
  }
}
