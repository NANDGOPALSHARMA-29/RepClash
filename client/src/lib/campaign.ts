import { PUSHUP_CONFIG } from './pushUpConfig';
import type { PushUpSnapshot } from './pushUpDetector';

export type Quest = { id: number; attempt: string; name: string; remaining: number };
export type World = {
  _id: number; title: string; intro: string; environment: string;
  color: string; image: string; boss: string; reward: string; xp: number;
};
export type Level = {
  _id: number; title: string; intro: string; chapter: number; x: number; boss: boolean; xp: number;
};
export type Challenge = {
  _id: number; title: string; story: string; completed: boolean; locked: boolean;
  target: number | null; xp: number; boss: boolean;
};
export type Progress = {
  world: number; level: number; done: number; xp: number; calibration: boolean;
  credit: number; restUntil: string | null; claimed: number[]; unlocked: number[]; portrait?: number;
};
export type JourneyMap = { chapters: World[]; progress: Progress };
export type Outcome = { finished: boolean; calibration: boolean; xp: number; done: number; credit: number };

type Point = [number, number, number, number];
export class CameraCycles {
  cycles: [Point, Point, Point][] = [];
  private top?: Point;
  private bottom?: Point;

  observe(s: PushUpSnapshot, elapsed: number) {
    // The detector keeps the phase armed during brief visibility dropouts.
    // Preserve existing evidence without recording any missing frames.
    if (s.postureArmed && !s.postureValid) return;
    if (!s.postureArmed || !s.postureValid || s.elbowAngle === null ||
        s.bodyAngle === null || s.bodyAlignmentAngle === null) {
      this.top = this.bottom = undefined;
      return;
    }
    const point: Point = [Math.max(0, Math.floor(elapsed)), s.elbowAngle, s.bodyAngle, s.bodyAlignmentAngle];
    if (s.state === 'READY_UP' && s.elbowAngle >= PUSHUP_CONFIG.upAngleMin && !this.top) this.top = point;
    if (s.state === 'DOWN' && !this.bottom && s.elbowAngle <= PUSHUP_CONFIG.downAngleMax) this.bottom = point;
    if (s.state === 'COMPLETED_UP' && this.top && this.bottom) {
      this.cycles.push([this.top, this.bottom, point]);
      this.top = point;
      this.bottom = undefined;
    }
  }
}
