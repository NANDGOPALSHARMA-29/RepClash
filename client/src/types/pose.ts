import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type CameraStatus =
  'idle' | 'requesting' | 'loading-model' | 'warming-up' | 'ready' | 'error';

export type FacingMode = 'user' | 'environment';

export type PoseViewMode = 'side' | 'unknown';

export interface PoseVisibilitySummary {
  hasPose: boolean;
  viewMode: PoseViewMode;
  readyForTracking: boolean;
  upperBodyReady: boolean;
  fullBodyReady: boolean;
  shouldersVisible: boolean;
  elbowsVisible: boolean;
  wristsVisible: boolean;
  hipsVisible: boolean;
  kneesVisible: boolean;
  anklesVisible: boolean;
  visibleCount: number;
  totalChecked: number;
  activeSide: 'left' | 'right' | 'none';
  guidance: string;
}

export interface PoseDetectionSnapshot {
  status: CameraStatus;
  error: string | null;
  visibility: PoseVisibilitySummary;
  fps: number;
  facingMode: FacingMode;
}

export type LandmarksFrameHandler = (
  landmarks: NormalizedLandmark[] | null,
  timestampMs: number,
  visibility: PoseVisibilitySummary,
) => void;

export const POSE_LANDMARK = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;
