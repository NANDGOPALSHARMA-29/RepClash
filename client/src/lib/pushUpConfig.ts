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
  /** Minimum shoulder–hip–ankle or shoulder–hip–knee angle (degrees). */
  bodyAlignmentMin: number;
  /** Maximum shoulder–hip–ankle angle (degrees). */
  bodyAlignmentMax: number;
  /** Minimum required visibility (0–1) for the more reliable side's shoulder, elbow and wrist. */
  minLandmarkVisibility: number;
  /** Hip and knee/ankle only establish posture, not the rep movement. */
  minLowerBodyVisibility: number;
  /** Lower threshold (0–1) used strictly for rendering faded skeleton lines. */
  drawMinVisibility: number;
  /** Freeze an armed rep across a short loss of visual confidence. */
  visibilityGraceMs: number;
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
  upAngleMin: 139,
  downAngleMax: 110,
  upHysteresisExit: 135,
  downHysteresisExit: 115,
  maxBodyHorizontalAngle: 45,
  bodyAlignmentMin: 137,
  bodyAlignmentMax: 180,
  minLandmarkVisibility: 0.25,
  minLowerBodyVisibility: 0.20,
  drawMinVisibility: 0.20,
  visibilityGraceMs: 375,
  plankStableMs: 200,
  emaAlpha: 0.68,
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
