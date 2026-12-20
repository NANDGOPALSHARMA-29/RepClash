/**
 * Centralized initial calibration thresholds for REP-CLASH push-up detection.
 * Prioritizes reliable repetition counting with basic anti-standing protection.
 */
export interface PushUpConfig {
  /** Minimum elbow angle (degrees) considered an UP position. */
  upAngleMin: number;
  /** Maximum elbow angle (degrees) considered a valid DOWN position. */
  downAngleMax: number;
  /** Hysteresis exit angle (degrees) below UP before prompting descent. */
  upHysteresisExit: number;
  /** Hysteresis exit angle (degrees) above DOWN before prompting ascent. */
  downHysteresisExit: number;
  /** Flexible max angle (degrees) from horizontal to reject vertical standing (~60–90°). */
  maxBodyHorizontalAngle: number;
  /** Minimum shoulder–hip–ankle angle (degrees) for a reasonably straight body line (145–180°). */
  bodyAlignmentMin: number;
  /** Maximum shoulder–hip–ankle angle (degrees). */
  bodyAlignmentMax: number;
  /** Minimum required visibility (0–1) for the more reliable side's shoulder, elbow, wrist, hip & ankle. */
  minLandmarkVisibility: number;
  /** Lower threshold (0–1) used strictly for rendering faded skeleton lines. */
  drawMinVisibility: number;
  /** Duration (ms) a valid plank must be held continuously before arming the counter. */
  plankStableMs: number;
  /** Exponential Moving Average factor (0–1) applied to landmark-derived angles. */
  emaAlpha: number;
  /** Consecutive valid frames required for state transitions. */
  confirmFrames: number;
  /** Minimum cooldown (ms) between consecutive counted reps to prevent duplicates. */
  repCooldownMs: number;
  /** Recommended camera angle label shown in pre-workout guidance. */
  recommendedCameraAngle: string;
}

export const PUSHUP_CONFIG: PushUpConfig = {
  upAngleMin: 150,
  downAngleMax: 100,
  upHysteresisExit: 142,
  downHysteresisExit: 108,
  maxBodyHorizontalAngle: 45,
  bodyAlignmentMin: 145,
  bodyAlignmentMax: 180,
  minLandmarkVisibility: 0.5,
  drawMinVisibility: 0.25,
  plankStableMs: 300,
  emaAlpha: 0.55,
  confirmFrames: 2,
  repCooldownMs: 250,
  recommendedCameraAngle: 'side view (~90°)',
};

export const PUSHUP_MESSAGES = {
  positionBody: 'Stand down: push-up position required',
  keepHorizontal: 'Keep your body horizontal',
  straightenHips: 'Straighten your hips',
  extendArms: 'Extend your arms',
  moveFurtherDown: 'Move further down',
  repCompleted: 'Push-up completed!',
} as const;
