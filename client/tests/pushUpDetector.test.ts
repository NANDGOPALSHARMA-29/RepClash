import assert from 'node:assert/strict';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { isValidPushupPosition } from '../src/lib/postureGate';
import { PushUpDetector } from '../src/lib/pushUpDetector';

function makeEmptyPose(vis = 0.2): NormalizedLandmark[] {
  return Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: vis }));
}

/** Side-view horizontal plank pose with controllable elbow angle, hip sag, knee bend, and visibility. */
function makePlankPose(opts: {
  elbowDeg: number;
  vis?: number;
  hipSagY?: number;
  kneeBendY?: number;
  tiltY?: number;
}): NormalizedLandmark[] {
  const { elbowDeg, vis = 0.92, hipSagY = 0, kneeBendY = 0, tiltY = 0 } = opts;
  const pose = makeEmptyPose(0.2);

  // Left side chain facing right (horizontal body at y = 0.45).
  const shoulder = { x: 0.25, y: 0.45, z: 0, visibility: vis };
  const hip = { x: 0.50, y: 0.45 + hipSagY, z: 0, visibility: vis };
  const knee = { x: 0.65, y: 0.45 + kneeBendY + tiltY * 0.6, z: 0, visibility: vis };
  const ankle = { x: 0.80, y: 0.45 + tiltY, z: 0, visibility: vis };

  // Place wrist at y = 0.68 below shoulder, bend elbow outward along x to achieve target angle.
  const wrist = { x: 0.25, y: 0.68, z: 0, visibility: vis };
  const rad = (elbowDeg * Math.PI) / 180;
  // Upper arm vector length L, solve elbow offset for symmetric angle around shoulder–wrist midpoint.
  const halfGap = (wrist.y - shoulder.y) / 2;
  const elbowXOffset = Math.max(0, halfGap / Math.max(0.05, Math.tan(rad / 2)));
  const elbow = {
    x: shoulder.x - elbowXOffset,
    y: (shoulder.y + wrist.y) / 2,
    z: 0,
    visibility: vis,
  };

  pose[11] = shoulder;
  pose[13] = elbow;
  pose[15] = wrist;
  pose[23] = hip;
  pose[25] = knee;
  pose[27] = ankle;
  return pose;
}

/** Side-view standing pose with controllable knee lift and elbow bend. */
function makeStandingPose(opts?: { elbowBend?: boolean; kneeLiftY?: number; vis?: number }): NormalizedLandmark[] {
  const { elbowBend = false, kneeLiftY = 0, vis = 0.92 } = opts ?? {};
  const pose = makeEmptyPose(0.2);

  pose[11] = { x: 0.50, y: 0.20, z: 0, visibility: vis }; // shoulder
  pose[13] = { x: elbowBend ? 0.58 : 0.50, y: 0.36, z: 0, visibility: vis }; // elbow
  pose[15] = { x: elbowBend ? 0.50 : 0.50, y: elbowBend ? 0.34 : 0.50, z: 0, visibility: vis }; // wrist
  pose[23] = { x: 0.50, y: 0.50, z: 0, visibility: vis }; // hip
  pose[25] = { x: 0.50 + (kneeLiftY > 0 ? 0.12 : 0), y: 0.70 - kneeLiftY, z: 0, visibility: vis }; // knee
  pose[27] = { x: 0.50, y: 0.90, z: 0, visibility: vis }; // ankle
  return pose;
}

/** Side-view squatting pose. */
function makeSquatPose(vis = 0.92): NormalizedLandmark[] {
  const pose = makeEmptyPose(0.2);
  pose[11] = { x: 0.45, y: 0.35, z: 0, visibility: vis };
  pose[13] = { x: 0.55, y: 0.45, z: 0, visibility: vis };
  pose[15] = { x: 0.65, y: 0.45, z: 0, visibility: vis };
  pose[23] = { x: 0.38, y: 0.62, z: 0, visibility: vis };
  pose[25] = { x: 0.56, y: 0.65, z: 0, visibility: vis };
  pose[27] = { x: 0.50, y: 0.90, z: 0, visibility: vis };
  return pose;
}

function feedFrames(
  detector: PushUpDetector,
  pose: NormalizedLandmark[] | null,
  count: number,
  startMs: number,
  stepMs = 100,
) {
  let snap = detector.getSnapshot();
  for (let i = 0; i < count; i++) {
    snap = detector.update(pose, startMs + i * stepMs);
  }
  return snap;
}

// --- Posture Gate unit checks ---
{
  const standGate = isValidPushupPosition(makeStandingPose());
  assert.equal(standGate.valid, false);
  assert.equal(standGate.visibilityStatus, 'ok');
  assert.ok(standGate.bodyAngle !== null && standGate.bodyAngle > 70);

  const sagGate = isValidPushupPosition(makePlankPose({ elbowDeg: 165, hipSagY: 0.16 }));
  assert.equal(sagGate.valid, false);
  assert.ok(sagGate.rejectionReason?.includes('Straighten your hips'));

  const plankGate = isValidPushupPosition(makePlankPose({ elbowDeg: 165 }));
  assert.equal(plankGate.valid, true);
  assert.equal(plankGate.visibilityStatus, 'ok');
  assert.equal(plankGate.rejectionReason, null);
  console.log('PASS GATE: Standing rejected, hip sag rejected, valid plank accepted');
}

// --- Test 1: Standing still -> 0 reps ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  const snap = feedFrames(d, makeStandingPose(), 30, 0);
  assert.equal(snap.reps, 0);
  assert.equal(snap.postureValid, false);
  assert.equal(snap.state, 'WAITING_FOR_PLANK');
  console.log('PASS 1: Standing still -> 0 reps');
}

// --- Test 2: Standing and moving knees up/down -> 0 reps ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  for (let i = 0; i < 40; i++) {
    const kneeLiftY = i % 6 < 3 ? 0.18 : 0;
    const snap = d.update(makeStandingPose({ kneeLiftY }), i * 100);
    assert.equal(snap.reps, 0);
    assert.equal(snap.postureValid, false);
  }
  console.log('PASS 2: Standing and moving knees -> 0 reps');
}

// --- Test 3: Standing and bending elbows -> 0 reps ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  for (let i = 0; i < 40; i++) {
    const elbowBend = i % 8 < 4;
    const snap = d.update(makeStandingPose({ elbowBend }), i * 100);
    assert.equal(snap.reps, 0);
    assert.equal(snap.postureValid, false);
  }
  console.log('PASS 3: Standing and bending elbows -> 0 reps');
}

// --- Test 4: Squatting -> 0 reps ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  for (let i = 0; i < 20; i++) {
    const pose = i % 2 === 0 ? makeSquatPose() : makeStandingPose();
    const snap = d.update(pose, i * 150);
    assert.equal(snap.reps, 0);
    assert.equal(snap.postureValid, false);
  }
  console.log('PASS 4: Squatting -> 0 reps');
}

// --- Test 5: Half push-up -> 0 reps ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  // Arm counter: 500ms stable plank + 3 frames at UP (>=155°)
  const armed = feedFrames(d, makePlankPose({ elbowDeg: 165 }), 10, 0);
  assert.equal(armed.state, 'READY_UP');
  // Half bend to 112° (must NOT transition to DOWN <=95°)
  const mid = feedFrames(d, makePlankPose({ elbowDeg: 112 }), 6, 1000);
  assert.equal(mid.state, 'READY_UP');
  const end = feedFrames(d, makePlankPose({ elbowDeg: 165 }), 6, 1700);
  assert.equal(end.reps, 0);
  console.log('PASS 5: Half push-up -> 0 reps');
}

// --- Test 6: Valid full push-up -> exactly 1 rep & strict state sequence ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  const states: string[] = [d.getSnapshot().state];
  const step = (pose: NormalizedLandmark[], n: number, startMs: number) => {
    for (let i = 0; i < n; i++) {
      const s = d.update(pose, startMs + i * 100);
      if (states[states.length - 1] !== s.state) states.push(s.state);
    }
  };
  step(makePlankPose({ elbowDeg: 165 }), 10, 0);
  step(makePlankPose({ elbowDeg: 88 }), 4, 1100);
  step(makePlankPose({ elbowDeg: 165 }), 5, 1600);
  assert.equal(d.getSnapshot().reps, 1);
  assert.equal(
    states.join('->'),
    'WAITING_FOR_PLANK->READY_UP->DOWN->COMPLETED_UP->READY_UP',
  );
  console.log(`PASS 6: Valid full push-up -> 1 rep (${states.join('->')})`);
}

// --- Test 7: Repeated camera frames -> no duplicate reps ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  feedFrames(d, makePlankPose({ elbowDeg: 165 }), 12, 0);
  feedFrames(d, makePlankPose({ elbowDeg: 88 }), 40, 1200);
  feedFrames(d, makePlankPose({ elbowDeg: 165 }), 40, 6000);
  assert.equal(d.getSnapshot().reps, 1);
  console.log('PASS 7: Repeated camera frames -> 1 rep (no duplicates)');
}

// --- Test 8: Losing body visibility during rep -> cancels incomplete rep, no false reps ---
{
  const d = new PushUpDetector({ emaAlpha: 1 });
  feedFrames(d, makePlankPose({ elbowDeg: 165 }), 10, 0);
  const down = feedFrames(d, makePlankPose({ elbowDeg: 88 }), 4, 1100);
  assert.equal(down.state, 'DOWN');

  // Drop visibility below threshold (0.25 < 0.35 lower / 0.45 upper)
  const lost = feedFrames(d, makePlankPose({ elbowDeg: 165, vis: 0.25 }), 4, 1600);
  assert.equal(lost.postureValid, false);
  assert.equal(lost.postureArmed, false);
  assert.equal(lost.state, 'WAITING_FOR_PLANK');
  assert.equal(lost.reps, 0);

  // Restore valid UP plank for 1s — must re-arm cleanly with 0 phantom reps.
  const restored = feedFrames(d, makePlankPose({ elbowDeg: 165, vis: 0.92 }), 10, 2200);
  assert.equal(restored.state, 'READY_UP');
  assert.equal(restored.reps, 0);
  console.log('PASS 8: Losing body visibility -> incomplete rep cancelled, 0 false reps');
}
