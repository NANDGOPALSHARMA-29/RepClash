import { strict as assert } from 'node:assert';
import { cameraConstraints, setWidestZoom } from '../src/lib/cameraFraming';
import { profiles } from '../src/lib/posePerformance';

for (const tier of ['lite', 'full', 'heavy'] as const) {
  const portrait = cameraConstraints(tier, 'user', true, true);
  const wide = cameraConstraints(tier, 'environment', true, false);
  assert.deepEqual(portrait.aspectRatio, { ideal: 3 / 4 });
  assert.deepEqual(wide.aspectRatio, { ideal: 16 / 9 });
  assert.deepEqual(wide.width, { ideal: profiles[tier].width });
  assert.deepEqual(wide.height, { ideal: profiles[tier].height });
  assert.deepEqual(cameraConstraints(tier, 'user', true, false), {
    ...wide, facingMode: { ideal: 'user' }, resizeMode: { ideal: 'none' },
  });
  assert.deepEqual(portrait.height, { ideal: profiles[tier].width * 7 / 8 });
  assert.deepEqual(portrait.width, { ideal: profiles[tier].width * 21 / 32 });
  const desktop = cameraConstraints(tier, 'user', false, true);
  assert.deepEqual(desktop.width, { ideal: profiles[tier].width });
  assert.deepEqual(desktop.height, { ideal: profiles[tier].height });
  assert.equal(desktop.aspectRatio, undefined);
}

let constraints: MediaTrackConstraints | undefined;
const track = {
  getCapabilities: () => ({ zoom: { min: 0.5 } }),
  getSettings: () => ({ zoom: 1 }),
  getConstraints: () => ({ width: { ideal: 560 } }),
  applyConstraints: async (value: MediaTrackConstraints) => {
    constraints = value;
  },
} as unknown as MediaStreamTrack;
await setWidestZoom(track);
assert.deepEqual(constraints, { width: { ideal: 560 }, advanced: [{ zoom: 0.5 }] });
await setWidestZoom({} as MediaStreamTrack);
console.log('Camera framing checks passed');
