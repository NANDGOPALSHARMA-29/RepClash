import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { POSE_LANDMARK, type PoseVisibilitySummary } from '../types/pose';
import { PUSHUP_CONFIG, PUSHUP_MESSAGES } from './pushUpConfig';

export const MIN_VISIBILITY = PUSHUP_CONFIG.minLandmarkVisibility;
const DRAW_MIN_VISIBILITY = PUSHUP_CONFIG.drawMinVisibility;

const BODY_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [POSE_LANDMARK.LEFT_SHOULDER, POSE_LANDMARK.RIGHT_SHOULDER],
  [POSE_LANDMARK.LEFT_SHOULDER, POSE_LANDMARK.LEFT_ELBOW],
  [POSE_LANDMARK.LEFT_ELBOW, POSE_LANDMARK.LEFT_WRIST],
  [POSE_LANDMARK.RIGHT_SHOULDER, POSE_LANDMARK.RIGHT_ELBOW],
  [POSE_LANDMARK.RIGHT_ELBOW, POSE_LANDMARK.RIGHT_WRIST],
  [POSE_LANDMARK.LEFT_SHOULDER, POSE_LANDMARK.LEFT_HIP],
  [POSE_LANDMARK.RIGHT_SHOULDER, POSE_LANDMARK.RIGHT_HIP],
  [POSE_LANDMARK.LEFT_HIP, POSE_LANDMARK.RIGHT_HIP],
  [POSE_LANDMARK.LEFT_HIP, POSE_LANDMARK.LEFT_KNEE],
  [POSE_LANDMARK.LEFT_KNEE, POSE_LANDMARK.LEFT_ANKLE],
  [POSE_LANDMARK.RIGHT_HIP, POSE_LANDMARK.RIGHT_KNEE],
  [POSE_LANDMARK.RIGHT_KNEE, POSE_LANDMARK.RIGHT_ANKLE],
];

const KEY_JOINTS: ReadonlyArray<number> = [
  POSE_LANDMARK.LEFT_SHOULDER,
  POSE_LANDMARK.RIGHT_SHOULDER,
  POSE_LANDMARK.LEFT_ELBOW,
  POSE_LANDMARK.RIGHT_ELBOW,
  POSE_LANDMARK.LEFT_WRIST,
  POSE_LANDMARK.RIGHT_WRIST,
  POSE_LANDMARK.LEFT_HIP,
  POSE_LANDMARK.RIGHT_HIP,
  POSE_LANDMARK.LEFT_KNEE,
  POSE_LANDMARK.RIGHT_KNEE,
  POSE_LANDMARK.LEFT_ANKLE,
  POSE_LANDMARK.RIGHT_ANKLE,
];

function score(lm: NormalizedLandmark | undefined): number {
  return lm ? (lm.visibility ?? 0) : 0;
}

function isInFrame(lm: NormalizedLandmark | undefined): boolean {
  if (!lm) return false;
  return lm.x >= -0.02 && lm.x <= 1.02 && lm.y >= -0.02 && lm.y <= 1.02;
}

function isVisible(lm: NormalizedLandmark | undefined, threshold = MIN_VISIBILITY): boolean {
  return score(lm) >= threshold && isInFrame(lm);
}

export function createEmptyVisibility(
  guidance = `${PUSHUP_MESSAGES.positionBody} (${PUSHUP_CONFIG.recommendedCameraAngle})`,
): PoseVisibilitySummary {
  return {
    hasPose: false,
    viewMode: 'unknown',
    readyForTracking: false,
    upperBodyReady: false,
    fullBodyReady: false,
    shouldersVisible: false,
    elbowsVisible: false,
    wristsVisible: false,
    hipsVisible: false,
    kneesVisible: false,
    anklesVisible: false,
    visibleCount: 0,
    totalChecked: 6,
    activeSide: 'none',
    guidance,
  };
}

export function evaluatePoseVisibility(
  landmarks: NormalizedLandmark[] | null,
  threshold = MIN_VISIBILITY,
  lower = PUSHUP_CONFIG.minLowerBodyVisibility,
): PoseVisibilitySummary {
  if (!landmarks || landmarks.length === 0) {
    return createEmptyVisibility(PUSHUP_MESSAGES.positionBody);
  }

  const lS = landmarks[POSE_LANDMARK.LEFT_SHOULDER];
  const rS = landmarks[POSE_LANDMARK.RIGHT_SHOULDER];
  const lE = landmarks[POSE_LANDMARK.LEFT_ELBOW];
  const rE = landmarks[POSE_LANDMARK.RIGHT_ELBOW];
  const lW = landmarks[POSE_LANDMARK.LEFT_WRIST];
  const rW = landmarks[POSE_LANDMARK.RIGHT_WRIST];
  const lH = landmarks[POSE_LANDMARK.LEFT_HIP];
  const rH = landmarks[POSE_LANDMARK.RIGHT_HIP];
  const lK = landmarks[POSE_LANDMARK.LEFT_KNEE];
  const rK = landmarks[POSE_LANDMARK.RIGHT_KNEE];
  const lA = landmarks[POSE_LANDMARK.LEFT_ANKLE];
  const rA = landmarks[POSE_LANDMARK.RIGHT_ANKLE];

  const shouldersVisible = isVisible(lS, threshold) || isVisible(rS, threshold);
  const elbowsVisible = isVisible(lE, threshold) || isVisible(rE, threshold);
  const wristsVisible = isVisible(lW, threshold) || isVisible(rW, threshold);
  const hipsVisible = isVisible(lH, lower) || isVisible(rH, lower);
  const kneesVisible = isVisible(lK, lower) || isVisible(rK, lower);
  const anklesVisible = isVisible(lA, lower) || isVisible(rA, lower);

  // Reject front-facing orientation: require side-view (~90°) camera angle only.
  const facingCamera =
    isVisible(lS, threshold) &&
    isVisible(rS, threshold) &&
    lS !== undefined &&
    rS !== undefined &&
    Math.abs(lS.x - rS.x) >= 0.16;

  const leftChainComplete =
    isVisible(lS, threshold) &&
    isVisible(lE, threshold) &&
    isVisible(lW, threshold) &&
    isVisible(lH, lower) &&
    (isVisible(lA, lower) || isVisible(lK, lower));
  const rightChainComplete =
    isVisible(rS, threshold) &&
    isVisible(rE, threshold) &&
    isVisible(rW, threshold) &&
    isVisible(rH, lower) &&
    (isVisible(rA, lower) || isVisible(rK, lower));

  const leftMin = Math.min(score(lS), score(lE), score(lW), score(lH), isVisible(lA, lower) ? score(lA) : score(lK));
  const rightMin = Math.min(score(rS), score(rE), score(rW), score(rH), isVisible(rA, lower) ? score(rA) : score(rK));

  let activeSide: 'left' | 'right' | 'none' = 'none';
  if (!facingCamera) {
    if (leftChainComplete && rightChainComplete) {
      activeSide = leftMin >= rightMin ? 'left' : 'right';
    } else if (leftChainComplete) {
      activeSide = 'left';
    } else if (rightChainComplete) {
      activeSide = 'right';
    }
  }

  const visibleCount = [
    shouldersVisible,
    elbowsVisible,
    wristsVisible,
    hipsVisible,
    kneesVisible,
    anklesVisible,
  ].filter(Boolean).length;

  const upperBodyReady = shouldersVisible && elbowsVisible && wristsVisible;
  const readyForTracking = !facingCamera && (leftChainComplete || rightChainComplete);
  const fullBodyReady = readyForTracking && (activeSide === 'left'
    ? isVisible(lK, lower) && isVisible(lA, lower)
    : isVisible(rK, lower) && isVisible(rA, lower));
  const viewMode = readyForTracking ? 'side' : 'unknown';

  const guidance = facingCamera
    ? 'Turn sideways (~90°)'
    : readyForTracking
      ? `Side view locked (${activeSide})`
      : PUSHUP_MESSAGES.positionBody;

  return {
    hasPose: true,
    viewMode,
    readyForTracking,
    upperBodyReady,
    fullBodyReady,
    shouldersVisible,
    elbowsVisible,
    wristsVisible,
    hipsVisible,
    kneesVisible,
    anklesVisible,
    visibleCount,
    totalChecked: 6,
    activeSide,
    guidance,
  };
}

export function drawPoseSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[] | null,
  width: number,
  height: number,
  mirrored: boolean,
): void {
  ctx.clearRect(0, 0, width, height);
  if (!landmarks || landmarks.length === 0) return;

  ctx.save();
  if (mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const [startIdx, endIdx] of BODY_CONNECTIONS) {
    const start = landmarks[startIdx];
    const end = landmarks[endIdx];
    if (!start || !end) continue;

    const minVis = Math.min(score(start), score(end));
    if (minVis < DRAW_MIN_VISIBILITY) continue;

    const strong = minVis >= MIN_VISIBILITY;
    ctx.beginPath();
    ctx.moveTo(start.x * width, start.y * height);
    ctx.lineTo(end.x * width, end.y * height);
    ctx.lineWidth = strong ? 3.5 : 2;
    ctx.strokeStyle = strong ? 'rgba(200, 255, 0, 0.92)' : 'rgba(244, 246, 241, 0.35)';
    ctx.stroke();
  }

  for (const idx of KEY_JOINTS) {
    const lm = landmarks[idx];
    const vis = score(lm);
    if (!lm || vis < DRAW_MIN_VISIBILITY) continue;

    const strong = vis >= MIN_VISIBILITY;
    const x = lm.x * width;
    const y = lm.y * height;

    ctx.beginPath();
    ctx.arc(x, y, strong ? 5.5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = strong ? '#c8ff00' : 'rgba(244, 246, 241, 0.5)';
    ctx.fill();

    if (strong) {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(8, 9, 10, 0.85)';
      ctx.stroke();
    }
  }

  ctx.restore();
}
