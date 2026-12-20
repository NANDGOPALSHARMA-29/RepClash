import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { POSE_LANDMARK } from '../types/pose';
import { PUSHUP_CONFIG, PUSHUP_MESSAGES, type PushUpConfig } from './pushUpConfig';

export type VisibilityStatus = 'ok' | 'low' | 'missing';
export type PostureSide = 'left' | 'right' | 'none';

export interface PostureGateResult {
  valid: boolean;
  rejectionReason: string | null;
  bodyAngle: number | null; // degrees from image horizontal axis (0° = horizontal, 90° = vertical)
  bodyAlignmentAngle: number | null; // shoulder-hip-ankle angle (145–180° valid)
  visibilityStatus: VisibilityStatus;
  minVisibility: number;
  activeSide: PostureSide;
}

export interface SideChainLandmarks {
  side: 'left' | 'right';
  shoulder: NormalizedLandmark;
  elbow: NormalizedLandmark;
  wrist: NormalizedLandmark;
  hip: NormalizedLandmark;
  ankle: NormalizedLandmark;
  minVisibility: number;
  avgVisibility: number;
  weakestLandmark: { name: string; score: number };
}

export function calculateAngle(
  a: Pick<NormalizedLandmark, 'x' | 'y'>,
  b: Pick<NormalizedLandmark, 'x' | 'y'>,
  c: Pick<NormalizedLandmark, 'x' | 'y'>,
): number {
  const abX = a.x - b.x;
  const abY = a.y - b.y;
  const cbX = c.x - b.x;
  const cbY = c.y - b.y;

  const dot = abX * cbX + abY * cbY;
  const magAB = Math.hypot(abX, abY);
  const magCB = Math.hypot(cbX, cbY);

  if (magAB === 0 || magCB === 0) return 0;

  const cosine = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(cosine) * 180) / Math.PI;
}

/**
 * Angle between the shoulder→ankle vector and the image horizontal axis.
 * Returns 0° when horizontal and 90° when vertical (standing).
 */
export function calculateHorizontalAngle(
  shoulder: Pick<NormalizedLandmark, 'x' | 'y'>,
  ankle: Pick<NormalizedLandmark, 'x' | 'y'>,
): number {
  const dx = Math.abs(ankle.x - shoulder.x);
  const dy = Math.abs(ankle.y - shoulder.y);
  if (dx === 0 && dy === 0) return 90;
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

export function getLandmarkVisibility(lm: NormalizedLandmark | undefined): number {
  return lm ? (lm.visibility ?? 0) : 0;
}

export function readSideChainLandmarks(
  landmarks: NormalizedLandmark[],
  side: 'left' | 'right',
): SideChainLandmarks | null {
  const shoulder =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_SHOULDER : POSE_LANDMARK.RIGHT_SHOULDER];
  const elbow =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_ELBOW : POSE_LANDMARK.RIGHT_ELBOW];
  const wrist =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_WRIST : POSE_LANDMARK.RIGHT_WRIST];
  const hip = landmarks[side === 'left' ? POSE_LANDMARK.LEFT_HIP : POSE_LANDMARK.RIGHT_HIP];
  const ankle =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_ANKLE : POSE_LANDMARK.RIGHT_ANKLE];

  if (!shoulder || !elbow || !wrist || !hip || !ankle) {
    return null;
  }

  const pairs: Array<[string, number]> = [
    ['shoulder', getLandmarkVisibility(shoulder)],
    ['elbow', getLandmarkVisibility(elbow)],
    ['wrist', getLandmarkVisibility(wrist)],
    ['hip', getLandmarkVisibility(hip)],
    ['ankle', getLandmarkVisibility(ankle)],
  ];
  const scores = pairs.map(([, s]) => s);
  const weakest = pairs.reduce((min, cur) => (cur[1] < min[1] ? cur : min));

  return {
    side,
    shoulder,
    elbow,
    wrist,
    hip,
    ankle,
    minVisibility: Math.min(...scores),
    avgVisibility: scores.reduce((sum, v) => sum + v, 0) / scores.length,
    weakestLandmark: { name: weakest[0], score: weakest[1] },
  };
}

/**
 * Simplified posture gate for reliable side-view push-up counting.
 * Uses the more reliable visible side so occlusion on the far side does not break counting.
 */
export function isValidPushupPosition(
  landmarks: NormalizedLandmark[] | null,
  config: PushUpConfig = PUSHUP_CONFIG,
): PostureGateResult {
  if (!landmarks || landmarks.length === 0) {
    return {
      valid: false,
      rejectionReason: PUSHUP_MESSAGES.positionBody,
      bodyAngle: null,
      bodyAlignmentAngle: null,
      visibilityStatus: 'missing',
      minVisibility: 0,
      activeSide: 'none',
    };
  }

  const leftChain = readSideChainLandmarks(landmarks, 'left');
  const rightChain = readSideChainLandmarks(landmarks, 'right');

  // Accept whichever side meets >= 0.50 visibility on shoulder, elbow, wrist, hip & ankle.
  const validChains = [leftChain, rightChain].filter(
    (c): c is SideChainLandmarks => c !== null && c.minVisibility >= config.minLandmarkVisibility,
  );

  if (validChains.length === 0) {
    const bestChain = [leftChain, rightChain]
      .filter((c): c is SideChainLandmarks => c !== null)
      .sort((a, b) => b.avgVisibility - a.avgVisibility)[0];
    const bestVis = bestChain?.minVisibility ?? 0;
    const reason = bestChain
      ? `Low visibility: ${bestChain.weakestLandmark.name} ${Math.round(bestChain.weakestLandmark.score * 100)}% (< ${Math.round(config.minLandmarkVisibility * 100)}%)`
      : PUSHUP_MESSAGES.positionBody;

    return {
      valid: false,
      rejectionReason: reason,
      bodyAngle: null,
      bodyAlignmentAngle: null,
      visibilityStatus: bestChain ? 'low' : 'missing',
      minVisibility: Number(bestVis.toFixed(2)),
      activeSide: 'none',
    };
  }

  validChains.sort((a, b) =>
    b.minVisibility !== a.minVisibility
      ? b.minVisibility - a.minVisibility
      : b.avgVisibility - a.avgVisibility,
  );
  const chosen = validChains[0];

  const bodyAngle = calculateHorizontalAngle(chosen.shoulder, chosen.ankle);
  const bodyAlignmentAngle = calculateAngle(chosen.shoulder, chosen.hip, chosen.ankle);
  const minVisibility = Number(chosen.minVisibility.toFixed(2));

  // Basic standing protection: reject clearly vertical postures (> 45° from horizontal).
  if (bodyAngle > config.maxBodyHorizontalAngle) {
    return {
      valid: false,
      rejectionReason: `${PUSHUP_MESSAGES.positionBody} (body angle ${Math.round(bodyAngle)}° > ${config.maxBodyHorizontalAngle}°)`,
      bodyAngle: Math.round(bodyAngle),
      bodyAlignmentAngle: Math.round(bodyAlignmentAngle),
      visibilityStatus: 'ok',
      minVisibility,
      activeSide: chosen.side,
    };
  }

  // Flexible straight-body alignment check: 145°–180°.
  if (
    bodyAlignmentAngle < config.bodyAlignmentMin ||
    bodyAlignmentAngle > config.bodyAlignmentMax
  ) {
    return {
      valid: false,
      rejectionReason: `${PUSHUP_MESSAGES.straightenHips} (${Math.round(bodyAlignmentAngle)}° < ${config.bodyAlignmentMin}°)`,
      bodyAngle: Math.round(bodyAngle),
      bodyAlignmentAngle: Math.round(bodyAlignmentAngle),
      visibilityStatus: 'ok',
      minVisibility,
      activeSide: chosen.side,
    };
  }

  return {
    valid: true,
    rejectionReason: null,
    bodyAngle: Math.round(bodyAngle),
    bodyAlignmentAngle: Math.round(bodyAlignmentAngle),
    visibilityStatus: 'ok',
    minVisibility,
    activeSide: chosen.side,
  };
}
