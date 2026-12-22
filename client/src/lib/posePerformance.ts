export const profiles = {
  lite: { width: 640, height: 360, fps: 15 },
  full: { width: 960, height: 540, fps: 24 },
  heavy: { width: 1280, height: 720, fps: 30 },
} as const;

export type PoseTier = keyof typeof profiles;

interface DeviceHints {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

export function chooseTier(device: DeviceHints): PoseTier {
  const cores = device.hardwareConcurrency ?? 0;
  const memory = device.deviceMemory;
  if (device.connection?.saveData || cores <= 4 || (memory !== undefined && memory <= 4)) {
    return 'lite';
  }
  if (cores >= 8 && memory !== undefined && memory >= 8) return 'heavy';
  return 'full';
}

export function lighterTier(tier: PoseTier): PoseTier {
  return tier === 'heavy' ? 'full' : 'lite';
}

// Scope the measured limit to the original hardware tier. Data saver always wins.
const preference = 'rep-clash:pose:v1:';
export function preferredTier(device: DeviceHints): PoseTier {
  const base = chooseTier(device);
  try {
    const measured = localStorage.getItem(preference + base);
    if (measured === 'lite' || (measured === 'full' && base === 'heavy')) return measured;
  } catch {
    // Storage can be disabled.
  }
  return base;
}

export function rememberTier(device: DeviceHints, tier: PoseTier) {
  const base = chooseTier(device);
  if (profiles[tier].fps >= profiles[base].fps) return;
  try {
    localStorage.setItem(preference + base, tier);
  } catch {
    // The current session still uses its adaptive frame budget.
  }
}

// Pace inference independently of preview refresh. Leave time for UI and camera rendering.
export class PosePacer {
  private due = 0;
  private samples = 0;
  private total = 0;
  private slowWindows = 0;
  private readonly ceiling: number;
  fps: number;

  constructor(tier: PoseTier) {
    this.ceiling = profiles[tier].fps;
    this.fps = this.ceiling;
  }

  shouldProcess(now: number): boolean {
    if (now < this.due) return false;
    const interval = 1000 / this.fps;
    // Correct for display refresh quantization without catching up after a long stall.
    this.due = (now - this.due >= interval ? now : this.due) + interval;
    return true;
  }

  record(milliseconds: number): boolean {
    this.total += milliseconds;
    if (++this.samples < 15) return false;
    const frameCost = this.total / this.samples;
    this.total = this.samples = 0;
    const load = frameCost * this.fps;
    if (load > 620) {
      this.fps = Math.max(8, Math.floor(500 / frameCost));
    } else if (load < 380) {
      this.fps = Math.min(this.ceiling, this.fps + 2);
    }
    this.slowWindows = frameCost > 45 ? this.slowWindows + 1 : 0;
    return this.slowWindows >= 2;
  }
}
