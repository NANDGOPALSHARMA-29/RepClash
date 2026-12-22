import assert from 'node:assert/strict';
import {
  chooseTier,
  lighterTier,
  PosePacer,
  preferredTier,
  profiles,
  rememberTier,
} from '../src/lib/posePerformance';

assert.equal(chooseTier({}), 'lite');
assert.equal(chooseTier({ hardwareConcurrency: 4, deviceMemory: 8 }), 'lite');
assert.equal(chooseTier({ hardwareConcurrency: 8, deviceMemory: 4 }), 'lite');
assert.equal(
  chooseTier({ hardwareConcurrency: 8, deviceMemory: 8, connection: { saveData: true } }),
  'lite',
);
assert.equal(chooseTier({ hardwareConcurrency: 6 }), 'full');
assert.equal(chooseTier({ hardwareConcurrency: 8, deviceMemory: 8 }), 'heavy');
assert.equal(lighterTier('heavy'), 'full');
assert.equal(lighterTier('full'), 'lite');
assert.equal(lighterTier('lite'), 'lite');

const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const saved = new Map<string, string>();
const fast = { hardwareConcurrency: 8, deviceMemory: 8 };
try {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    },
  });
  assert.equal(preferredTier(fast), 'heavy');
  rememberTier(fast, 'full');
  assert.equal(preferredTier({ ...fast }), 'full');
  assert.equal(preferredTier({ ...fast, connection: { saveData: true } }), 'lite');
  rememberTier(fast, 'lite');
  assert.equal(preferredTier(fast), 'lite');
  assert.equal(preferredTier({ hardwareConcurrency: 6 }), 'full');
  Object.defineProperty(globalThis, 'localStorage', { value: null });
  rememberTier(fast, 'lite');
  assert.equal(preferredTier(fast), 'heavy');
} finally {
  if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
  else Reflect.deleteProperty(globalThis, 'localStorage');
}

for (const tier of ['lite', 'full', 'heavy'] as const) {
  const pacer = new PosePacer(tier);
  const ceiling = profiles[tier].fps;
  let frames = 0;
  for (let i = 0; i < 600; i++) {
    if (pacer.shouldProcess((i * 1000) / 60)) frames++;
  }
  assert.ok(Math.abs(frames - ceiling * 10) <= 1);
  assert.ok(pacer.shouldProcess(30000));
  assert.ok(!pacer.shouldProcess(30001));
  for (let i = 0; i < 29; i++) assert.equal(pacer.record(60), false);
  assert.equal(pacer.record(60), true);
  assert.equal(pacer.fps, 8);
  for (let i = 0; i < 180; i++) assert.equal(pacer.record(5), false);
  assert.equal(pacer.fps, ceiling);
}
console.log('PASS device selection, frame pacing, slow inference and recovery');
