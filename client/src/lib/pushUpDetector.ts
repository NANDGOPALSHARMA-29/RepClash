import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import {
  calculateAngle,
  isValidPushupPosition,
  readSideChainLandmarks,
  type PostureSide,
  type VisibilityStatus,
} from './postureGate';
import { PUSHUP_CONFIG, PUSHUP_MESSAGES, type PushUpConfig } from './pushUpConfig';

export { calculateAngle, isValidPushupPosition } from './postureGate';
export type { PostureGateResult, VisibilityStatus } from './postureGate';

export type PushUpState = 'WAITING_FOR_PLANK' | 'READY_UP' | 'DOWN' | 'COMPLETED_UP';
export type ActiveArm = PostureSide;

export interface PushUpSnapshot {
  reps: number;
  state: PushUpState;
  postureValid: boolean;
  postureArmed: boolean;
  bodyAngle: number | null;
  bodyAlignmentAngle: number | null;
  elbowAngle: number | null;
  activeArm: ActiveArm;
  visibilityStatus: VisibilityStatus;
  landmarkVisibility: number;
  rejectionReason: string | null;
  message: string;
}

function smoothValue(prev: number | null, next: number, alpha: number): number {
  return prev === null ? next : prev + alpha * (next - prev);
}

export class PushUpDetector {
  private readonly config: PushUpConfig;
  private reps = 0;
  private state: PushUpState = 'WAITING_FOR_PLANK';

  private smoothedElbowAngle: number | null = null;
  private bodyAngle: number | null = null;
  private bodyAlignmentAngle: number | null = null;
  private postureValid = false;
  private postureArmed = false;
  private activeArm: ActiveArm = 'none';
  private visibilityStatus: VisibilityStatus = 'missing';
  private landmarkVisibility = 0;
  private rejectionReason: string | null = null;
  private message: string = PUSHUP_MESSAGES.positionBody;

  private plankStableSince: number | null = null;
  private pendingTarget: 'READY_UP' | 'DOWN' | null = null;
  private consecutiveFrames = 0;
  private lastValidAt: number | null = null;
  private lastRepAt: number | null = null;

  constructor(config: Partial<PushUpConfig> = {}) {
    this.config = { ...PUSHUP_CONFIG, ...config };
  }

  public reset(): void {
    this.reps = 0;
    this.state = 'WAITING_FOR_PLANK';
    this.smoothedElbowAngle = null;
    this.bodyAngle = null;
    this.bodyAlignmentAngle = null;
    this.postureValid = false;
    this.postureArmed = false;
    this.activeArm = 'none';
    this.visibilityStatus = 'missing';
    this.landmarkVisibility = 0;
    this.rejectionReason = null;
    this.message = PUSHUP_MESSAGES.positionBody;
    this.plankStableSince = null;
    this.pendingTarget = null;
    this.consecutiveFrames = 0;
    this.lastValidAt = null;
    this.lastRepAt = null;
  }

  public pause(): PushUpSnapshot {
    this.cancelInProgressRep('Paused');
    return this.getSnapshot();
  }

  public getSnapshot(): PushUpSnapshot {
    return {
      reps: this.reps,
      state: this.state,
      postureValid: this.postureValid,
      postureArmed: this.postureArmed,
      bodyAngle: this.bodyAngle,
      bodyAlignmentAngle: this.bodyAlignmentAngle,
      elbowAngle:
        this.smoothedElbowAngle !== null ? Math.round(this.smoothedElbowAngle) : null,
      activeArm: this.activeArm,
      visibilityStatus: this.visibilityStatus,
      landmarkVisibility: this.landmarkVisibility,
      rejectionReason: this.rejectionReason,
      message: this.message,
    };
  }

  private clearPending(): void {
    this.pendingTarget = null;
    this.consecutiveFrames = 0;
  }

  private confirmTransition(target: 'READY_UP' | 'DOWN', approaching = false): boolean {
    if (this.pendingTarget === target) {
      this.consecutiveFrames += 1;
    } else {
      this.pendingTarget = target;
      // During a quick turn the previous sample can be in the hysteresis
      // band. The current frame must still cross the full angle threshold.
      this.consecutiveFrames = approaching ? 2 : 1;
    }

    if (this.consecutiveFrames >= this.config.confirmFrames) {
      this.clearPending();
      return true;
    }
    return false;
  }

  private cancelInProgressRep(reason: string): void {
    this.lastValidAt = null;
    this.smoothedElbowAngle = null;
    this.postureValid = false;
    this.postureArmed = false;
    this.plankStableSince = null;
    this.clearPending();
    this.state = 'WAITING_FOR_PLANK';
    this.rejectionReason = reason;
    this.message = reason;
  }

  public update(
    landmarks: NormalizedLandmark[] | null,
    timestampMs: number,
  ): PushUpSnapshot {
    // Allow COMPLETED_UP to be observed for one frame, then return to READY_UP.
    if (this.state === 'COMPLETED_UP') {
      this.state = 'READY_UP';
    }

    // A long gap cannot connect a descent to a different attempt.
    if (!this.postureValid && this.lastValidAt !== null &&
        timestampMs - this.lastValidAt > this.config.visibilityGraceMs) {
      this.cancelInProgressRep(PUSHUP_MESSAGES.positionBody);
    }

    // MANDATORY POSTURE GATE: never process elbow transitions unless posture gate passes.
    const gate = isValidPushupPosition(landmarks, this.config);
    this.bodyAngle = gate.bodyAngle;
    this.bodyAlignmentAngle = gate.bodyAlignmentAngle;
    this.visibilityStatus = gate.visibilityStatus;
    this.landmarkVisibility = gate.minVisibility;
    this.activeArm = gate.activeSide;

    if (!gate.valid || !landmarks || gate.activeSide === 'none') {
      // Hold the last confirmed phase only. Never count a missing frame or
      // ignore a visible posture violation such as standing up.
      if (gate.visibilityStatus !== 'ok' && this.postureArmed && this.lastValidAt !== null &&
          timestampMs - this.lastValidAt <= this.config.visibilityGraceMs) {
        this.postureValid = false;
        this.rejectionReason = gate.rejectionReason;
        this.message = 'Reacquiring position...';
        this.clearPending();
        return this.getSnapshot();
      }
      this.cancelInProgressRep(gate.rejectionReason ?? PUSHUP_MESSAGES.positionBody);
      return this.getSnapshot();
    }

    const chain = readSideChainLandmarks(landmarks, gate.activeSide, this.config);
    if (!chain) {
      this.cancelInProgressRep(PUSHUP_MESSAGES.positionBody);
      return this.getSnapshot();
    }

    // Keep the same smoothing time as a 30 FPS feed. A fixed per-frame
    // weight blunts short turns at the top and bottom on slower phones.
    const elapsed = this.lastValidAt === null ? 1000 / 30 : timestampMs - this.lastValidAt;
    const alpha = 1 - (1 - this.config.emaAlpha) ** Math.max(1, elapsed * 30 / 1000);
    const previousAngle = this.postureValid && elapsed > 0 &&
      elapsed <= this.config.visibilityGraceMs ? this.smoothedElbowAngle : null;
    this.lastValidAt = timestampMs;
    this.postureValid = true;
    this.rejectionReason = null;

    const rawElbow = calculateAngle(chain.shoulder, chain.elbow, chain.wrist);
    this.smoothedElbowAngle = smoothValue(this.smoothedElbowAngle, rawElbow, alpha);
    const elbowAngle = this.smoothedElbowAngle;

    // Require a stable plank before arming the rep counter.
    if (!this.postureArmed) {
      if (this.plankStableSince === null) {
        this.plankStableSince = timestampMs;
      }

      const stableForMs = timestampMs - this.plankStableSince;
      if (stableForMs < this.config.plankStableMs) {
        const remainingMs = Math.ceil(this.config.plankStableMs - stableForMs);
        this.state = 'WAITING_FOR_PLANK';
        this.rejectionReason = `Hold valid plank (${remainingMs}ms left)`;
        this.message = PUSHUP_MESSAGES.extendArms;
        this.clearPending();
        return this.getSnapshot();
      }

      this.postureArmed = true;
    }

    const isUp = elbowAngle >= this.config.upAngleMin;
    const isDown = elbowAngle <= this.config.downAngleMax;

    // Strict State Machine: WAITING_FOR_PLANK -> READY_UP -> DOWN -> COMPLETED_UP -> READY_UP
    switch (this.state) {
      case 'WAITING_FOR_PLANK': {
        if (isUp && this.confirmTransition('READY_UP')) {
          this.state = 'READY_UP';
          this.message = PUSHUP_MESSAGES.moveFurtherDown;
        } else {
          if (!isUp) this.clearPending();
          this.rejectionReason = isUp
            ? 'Confirming UP position'
            : `Extend arms (${Math.round(elbowAngle)}° < ${this.config.upAngleMin}°)`;
          this.message = PUSHUP_MESSAGES.extendArms;
        }
        break;
      }

      case 'READY_UP': {
        const nearBottom = previousAngle !== null && previousAngle <= this.config.downHysteresisExit;
        if (isDown && this.confirmTransition('DOWN', nearBottom)) {
          this.state = 'DOWN';
          this.message = PUSHUP_MESSAGES.extendArms;
        } else {
          if (!isDown) this.clearPending();
          this.message = PUSHUP_MESSAGES.moveFurtherDown;
        }
        break;
      }

      case 'DOWN': {
        if (isUp) {
          const cooldownOk =
            this.lastRepAt === null || timestampMs - this.lastRepAt >= this.config.repCooldownMs;

          if (!cooldownOk) {
            this.rejectionReason = 'Cooldown active (duplicate prevention)';
            this.message = PUSHUP_MESSAGES.extendArms;
            this.clearPending();
            break;
          }

          const nearTop = previousAngle !== null && previousAngle >= this.config.upHysteresisExit;
          if (this.confirmTransition('READY_UP', nearTop)) {
            this.reps += 1;
            this.lastRepAt = timestampMs;
            this.state = 'COMPLETED_UP';
            this.message = PUSHUP_MESSAGES.repCompleted;
          } else {
            this.message = PUSHUP_MESSAGES.extendArms;
          }
        } else {
          this.clearPending();
          this.message = PUSHUP_MESSAGES.extendArms;
        }
        break;
      }
    }

    return this.getSnapshot();
  }
}
