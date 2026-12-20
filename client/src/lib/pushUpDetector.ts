import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { POSE_LANDMARK } from '../types/pose';
import { PUSHUP_CONFIG, PUSHUP_MESSAGES, type PushUpConfig } from './pushUpConfig';

export type PushUpState = 'WAITING_FOR_UP' | 'UP' | 'DOWN' | 'REP_COMPLETED';
export type AlignmentStatus = 'ok' | 'warning' | 'invalid' | 'unknown';
export type ActiveArm = 'left' | 'right' | 'none';

export interface PushUpSnapshot {
  reps: number;
  state: PushUpState;
  leftElbowAngle: number | null;
  rightElbowAngle: number | null;
  activeElbowAngle: number | null;
  activeArm: ActiveArm;
  bodyAlignmentAngle: number | null;
  alignmentStatus: AlignmentStatus;
  landmarkVisibility: number; // minimum visibility across required landmarks (0–1)
  rejectionReason: string | null;
  message: string;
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

function getVisibility(lm: NormalizedLandmark | undefined): number {
  return lm ? (lm.visibility ?? 0) : 0;
}

function smoothValue(prev: number | null, next: number, alpha: number): number {
  return prev === null ? next : prev + alpha * (next - prev);
}

interface SideChain {
  side: 'left' | 'right';
  shoulder: NormalizedLandmark;
  elbow: NormalizedLandmark;
  wrist: NormalizedLandmark;
  hip: NormalizedLandmark;
  ankle: NormalizedLandmark;
  minArmVis: number;
  minChainVis: number;
  avgChainVis: number;
}

function readSideChain(
  landmarks: NormalizedLandmark[],
  side: 'left' | 'right',
): SideChain | null {
  const shoulder =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_SHOULDER : POSE_LANDMARK.RIGHT_SHOULDER];
  const elbow =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_ELBOW : POSE_LANDMARK.RIGHT_ELBOW];
  const wrist =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_WRIST : POSE_LANDMARK.RIGHT_WRIST];
  const hip = landmarks[side === 'left' ? POSE_LANDMARK.LEFT_HIP : POSE_LANDMARK.RIGHT_HIP];
  const ankle =
    landmarks[side === 'left' ? POSE_LANDMARK.LEFT_ANKLE : POSE_LANDMARK.RIGHT_ANKLE];

  if (!shoulder || !elbow || !wrist || !hip || !ankle) return null;

  const armScores = [getVisibility(shoulder), getVisibility(elbow), getVisibility(wrist)];
  const chainScores = [...armScores, getVisibility(hip), getVisibility(ankle)];

  return {
    side,
    shoulder,
    elbow,
    wrist,
    hip,
    ankle,
    minArmVis: Math.min(...armScores),
    minChainVis: Math.min(...chainScores),
    avgChainVis: chainScores.reduce((sum, v) => sum + v, 0) / chainScores.length,
  };
}

export class PushUpDetector {
  private readonly config: PushUpConfig;
  private reps = 0;
  private state: PushUpState = 'WAITING_FOR_UP';

  private smoothedLeftElbow: number | null = null;
  private smoothedRightElbow: number | null = null;
  private smoothedBodyAlignment: number | null = null;

  private activeArm: ActiveArm = 'none';
  private activeElbowAngle: number | null = null;
  private alignmentStatus: AlignmentStatus = 'unknown';
  private landmarkVisibility = 0;
  private rejectionReason: string | null = null;
  private message: string = PUSHUP_MESSAGES.positionBody;

  private pendingTarget: 'UP' | 'DOWN' | null = null;
  private consecutiveFrames = 0;
  private lastRepAt: number | null = null;

  constructor(config: Partial<PushUpConfig> = {}) {
    this.config = { ...PUSHUP_CONFIG, ...config };
  }

  public reset(): void {
    this.reps = 0;
    this.state = 'WAITING_FOR_UP';
    this.smoothedLeftElbow = null;
    this.smoothedRightElbow = null;
    this.smoothedBodyAlignment = null;
    this.activeArm = 'none';
    this.activeElbowAngle = null;
    this.alignmentStatus = 'unknown';
    this.landmarkVisibility = 0;
    this.rejectionReason = null;
    this.message = PUSHUP_MESSAGES.extendArms;
    this.pendingTarget = null;
    this.consecutiveFrames = 0;
    this.lastRepAt = null;
  }

  public getSnapshot(): PushUpSnapshot {
    return {
      reps: this.reps,
      state: this.state,
      leftElbowAngle:
        this.smoothedLeftElbow !== null ? Math.round(this.smoothedLeftElbow) : null,
      rightElbowAngle:
        this.smoothedRightElbow !== null ? Math.round(this.smoothedRightElbow) : null,
      activeElbowAngle:
        this.activeElbowAngle !== null ? Math.round(this.activeElbowAngle) : null,
      activeArm: this.activeArm,
      bodyAlignmentAngle:
        this.smoothedBodyAlignment !== null ? Math.round(this.smoothedBodyAlignment) : null,
      alignmentStatus: this.alignmentStatus,
      landmarkVisibility: Number(this.landmarkVisibility.toFixed(2)),
      rejectionReason: this.rejectionReason,
      message: this.message,
    };
  }

  private clearPending(): void {
    this.pendingTarget = null;
    this.consecutiveFrames = 0;
  }

  private confirmTransition(target: 'UP' | 'DOWN'): boolean {
    if (this.pendingTarget === target) {
      this.consecutiveFrames += 1;
    } else {
      this.pendingTarget = target;
      this.consecutiveFrames = 1;
    }

    if (this.consecutiveFrames >= this.config.confirmFrames) {
      this.clearPending();
      return true;
    }
    return false;
  }

  public update(
    landmarks: NormalizedLandmark[] | null,
    timestampMs: number,
  ): PushUpSnapshot {
    // Allow REP_COMPLETED to show for a single completed frame, then return to UP.
    if (this.state === 'REP_COMPLETED') {
      this.state = 'UP';
    }

    if (!landmarks || landmarks.length === 0) {
      this.landmarkVisibility = 0;
      this.activeArm = 'none';
      this.activeElbowAngle = null;
      this.alignmentStatus = 'unknown';
      this.rejectionReason = 'No pose landmarks detected';
      this.message = PUSHUP_MESSAGES.positionBody;
      this.clearPending();
      return this.getSnapshot();
    }

    const leftChain = readSideChain(landmarks, 'left');
    const rightChain = readSideChain(landmarks, 'right');

    // Update debug elbow angles whenever that arm's 3 landmarks meet visibility threshold.
    if (leftChain && leftChain.minArmVis >= this.config.minLandmarkVisibility) {
      const rawLeft = calculateAngle(leftChain.shoulder, leftChain.elbow, leftChain.wrist);
      this.smoothedLeftElbow = smoothValue(
        this.smoothedLeftElbow,
        rawLeft,
        this.config.emaAlpha,
      );
    }
    if (rightChain && rightChain.minArmVis >= this.config.minLandmarkVisibility) {
      const rawRight = calculateAngle(rightChain.shoulder, rightChain.elbow, rightChain.wrist);
      this.smoothedRightElbow = smoothValue(
        this.smoothedRightElbow,
        rawRight,
        this.config.emaAlpha,
      );
    }

    // Select the more reliable full side chain (shoulder, elbow, wrist, hip, ankle >= 0.70).
    const candidates = [leftChain, rightChain].filter(
      (c): c is SideChain => c !== null && c.minChainVis >= this.config.minLandmarkVisibility,
    );

    if (candidates.length === 0) {
      const bestAvailableVis = Math.max(
        leftChain?.minChainVis ?? 0,
        rightChain?.minChainVis ?? 0,
      );
      this.landmarkVisibility = bestAvailableVis;
      this.activeArm = 'none';
      this.rejectionReason = `Low visibility (${Math.round(bestAvailableVis * 100)}% < ${Math.round(this.config.minLandmarkVisibility * 100)}%)`;
      this.message = PUSHUP_MESSAGES.positionBody;
      // Ignore unreliable frame without resetting workout state or rep count.
      this.clearPending();
      return this.getSnapshot();
    }

    candidates.sort((a, b) =>
      b.minChainVis !== a.minChainVis
        ? b.minChainVis - a.minChainVis
        : b.avgChainVis - a.avgChainVis,
    );
    const chosen = candidates[0];
    this.activeArm = chosen.side;
    this.landmarkVisibility = chosen.minChainVis;

    const elbowAngle =
      chosen.side === 'left' ? this.smoothedLeftElbow : this.smoothedRightElbow;

    if (elbowAngle === null) {
      this.rejectionReason = 'Unable to calculate elbow angle';
      this.message = PUSHUP_MESSAGES.positionBody;
      this.clearPending();
      return this.getSnapshot();
    }

    this.activeElbowAngle = elbowAngle;

    const rawAlignment = calculateAngle(chosen.shoulder, chosen.hip, chosen.ankle);
    this.smoothedBodyAlignment = smoothValue(
      this.smoothedBodyAlignment,
      rawAlignment,
      this.config.emaAlpha,
    );
    const bodyAngle = this.smoothedBodyAlignment;

    if (bodyAngle >= this.config.bodyAlignmentMin) {
      this.alignmentStatus = 'ok';
    } else if (bodyAngle >= this.config.bodyAlignmentWarnMin) {
      this.alignmentStatus = 'warning';
    } else {
      this.alignmentStatus = 'invalid';
    }

    // Reject frames with severely broken body alignment (< 150°) without resetting workout.
    if (this.alignmentStatus === 'invalid') {
      this.rejectionReason = `Body alignment ${Math.round(bodyAngle)}° < ${this.config.bodyAlignmentWarnMin}°`;
      this.message = PUSHUP_MESSAGES.keepBodyStraight;
      this.clearPending();
      return this.getSnapshot();
    }

    this.rejectionReason = null;

    const warnStraight = this.alignmentStatus === 'warning';
    const isUp = elbowAngle >= this.config.upAngleMin;
    const isDown = elbowAngle <= this.config.downAngleMax;

    // State machine: WAITING_FOR_UP -> UP -> DOWN -> REP_COMPLETED -> UP
    switch (this.state) {
      case 'WAITING_FOR_UP': {
        if (isUp && this.confirmTransition('UP')) {
          this.state = 'UP';
          this.message = warnStraight
            ? PUSHUP_MESSAGES.keepBodyStraight
            : PUSHUP_MESSAGES.moveFurtherDown;
        } else {
          if (!isUp) this.clearPending();
          this.message = warnStraight
            ? PUSHUP_MESSAGES.keepBodyStraight
            : PUSHUP_MESSAGES.extendArms;
        }
        break;
      }

      case 'UP': {
        if (isDown && this.confirmTransition('DOWN')) {
          this.state = 'DOWN';
          this.message = warnStraight
            ? PUSHUP_MESSAGES.keepBodyStraight
            : PUSHUP_MESSAGES.extendArms;
        } else if (elbowAngle < this.config.upHysteresisExit) {
          if (!isDown) this.clearPending();
          this.message = warnStraight
            ? PUSHUP_MESSAGES.keepBodyStraight
            : PUSHUP_MESSAGES.moveFurtherDown;
        } else {
          this.clearPending();
          this.message = warnStraight
            ? PUSHUP_MESSAGES.keepBodyStraight
            : PUSHUP_MESSAGES.moveFurtherDown;
        }
        break;
      }

      case 'DOWN': {
        if (isUp) {
          const cooldownElapsed =
            this.lastRepAt === null || timestampMs - this.lastRepAt >= this.config.repCooldownMs;

          if (!cooldownElapsed) {
            this.rejectionReason = 'Cooldown active (duplicate prevention)';
            this.message = PUSHUP_MESSAGES.extendArms;
            this.clearPending();
            break;
          }

          if (this.confirmTransition('UP')) {
            this.reps += 1;
            this.lastRepAt = timestampMs;
            this.state = 'REP_COMPLETED';
            this.message = PUSHUP_MESSAGES.repCompleted;
          } else {
            this.message = warnStraight
              ? PUSHUP_MESSAGES.keepBodyStraight
              : PUSHUP_MESSAGES.extendArms;
          }
        } else if (elbowAngle > this.config.downHysteresisExit) {
          this.clearPending();
          this.message = warnStraight
            ? PUSHUP_MESSAGES.keepBodyStraight
            : PUSHUP_MESSAGES.extendArms;
        } else {
          this.clearPending();
          this.message = warnStraight
            ? PUSHUP_MESSAGES.keepBodyStraight
            : PUSHUP_MESSAGES.extendArms;
        }
        break;
      }
    }

    return this.getSnapshot();
  }
}
