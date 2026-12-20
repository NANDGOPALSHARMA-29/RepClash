/**
 * Centralized initial calibration thresholds for REP-CLASH push-up detection.
 * These are starting calibration values and can be tuned through real-device testing.
 */
export interface PushUpConfig {
  /** Minimum elbow angle (degrees) considered a locked-out UP position. */
  upAngleMin: number;
  /** Maximum elbow angle (degrees) considered a valid bottom DOWN position. */
  downAngleMax: number;
  /** Hysteresis exit angle (degrees) below UP before showing descent coaching. */
  upHysteresisExit: number;
  /** Hysteresis exit angle (degrees) above DOWN before tracking return ascent. */
  downHysteresisExit: number;
  /** Minimum shoulder–hip–ankle angle (degrees) considered straight body alignment. */
  bodyAlignmentMin: number;
  /** Lower bound (degrees) for the body alignment warning zone (150–160°). */
  bodyAlignmentWarnMin: number;
  /** Minimum required landmark visibility (0–1) for shoulder, elbow, wrist, hip, and ankle. */
  minLandmarkVisibility: number;
  /** Lower threshold (0–1) used strictly for rendering faded skeleton lines. */
  drawMinVisibility: number;
  /** Exponential Moving Average factor (0–1) applied to landmark-derived angles. */
  emaAlpha: number;
  /** Number of consecutive valid frames required for a state transition (3–5 recommended). */
  confirmFrames: number;
  /** Minimum cooldown (ms) between consecutive counted reps to prevent duplicates. */
  repCooldownMs: number;
  /** Recommended camera angle label shown in pre-workout guidance. */
  recommendedCameraAngle: string;
}

export const PUSHUP_CONFIG: PushUpConfig = {
  upAngleMin: 155,
  downAngleMax: 95,
  upHysteresisExit: 148,
  downHysteresisExit: 103,
  bodyAlignmentMin: 160,
  bodyAlignmentWarnMin: 150,
  minLandmarkVisibility: 0.7,
  drawMinVisibility: 0.25,
  emaAlpha: 0.45,
  confirmFrames: 2,
  repCooldownMs: 0,
  recommendedCameraAngle: 'side view (~90°)',
};

export const PUSHUP_MESSAGES = {
  positionBody: 'Position your body inside the frame',
  extendArms: 'Extend your arms',
  moveFurtherDown: 'Move further down',
  keepBodyStraight: 'Keep your body straight',
  repCompleted: 'Push-up completed!',
} as const;
