import { CameraCycles } from '../src/lib/campaign';
import { evaluatePoseVisibility } from '../src/lib/poseDrawing';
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
  // Arm counter: stable plank followed by confirmed extension
  const armed = feedFrames(d, makePlankPose({ elbowDeg: 165 }), 10, 0);
  assert.equal(armed.state, 'READY_UP');
  // Half bend to 112° (must NOT transition to DOWN <=110°)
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

  // Drop visibility below threshold (0.19 < 0.20)
  const lost = feedFrames(d, makePlankPose({ elbowDeg: 165, vis: 0.19 }), 4, 1600);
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

// Close camera: ankle fades, but the knee and the working arm stay in view.
{
  const detector = new PushUpDetector();
  const evidence = new CameraCycles();
  let time = 0;
  function step(angle: number | null) {
    const pose = angle === null ? null : makePlankPose({ elbowDeg: angle, vis: 0.4 });
    if (pose) {
      pose[27].visibility = 0.09;
      pose[27].y = 0.95;
      const preview = evaluatePoseVisibility(pose);
      assert.equal(preview.readyForTracking, true);
      assert.equal(preview.fullBodyReady, false);
    }
    const snap = detector.update(pose, time);
    evidence.observe(snap, time);
    time += 80;
    return snap;
  }
  for (let i = 0; i < 10; i++) step(165);
  for (let rep = 1; rep <= 5; rep++) {
    for (let i = 0; i < 5; i++) step(85);
    assert.equal(step(null).state, 'DOWN');
    assert.equal(step(null).reps, rep - 1);
    for (let i = 0; i < 6; i++) step(165);
    assert.equal(detector.getSnapshot().reps, rep);
    assert.equal(evidence.cycles.length, rep);
  }
  console.log('PASS 9: 5/5 low-visibility reps and campaign cycles with brief gaps');
}

{
  const d = new PushUpDetector();
  const up = makePlankPose({ elbowDeg: 165 });
  feedFrames(d, up, 10, 0);
  feedFrames(d, makePlankPose({ elbowDeg: 85 }), 5, 1000);
  d.update(null, 1500);
  assert.equal(feedFrames(d, up, 10, 2000).reps, 0);
  feedFrames(d, makePlankPose({ elbowDeg: 85 }), 5, 3000);
  assert.equal(d.update(makeStandingPose(), 3500).postureArmed, false);
  assert.equal(feedFrames(d, up, 10, 3600).reps, 0);
  const weakArm = makePlankPose({ elbowDeg: 85 });
  weakArm[13].visibility = 0.1;
  feedFrames(d, weakArm, 6, 4600);
  assert.equal(feedFrames(d, up, 10, 5200).reps, 0);
  console.log('PASS 10: No phantom reps after a long gap, standing or hidden elbow');
}

// Continuous motion, without a pause at either end. Frame sampling drifts
// between reps, so checking the final count alone can hide a delayed rep.
for (const [fps, period, bottom] of [
  [8, 1000, 95], [8, 1440, 90], [10, 1150, 90], [12, 960, 90], [15, 1035, 95],
  [24, 1200, 90], [30, 1500, 90],
]) {
  const detector = new PushUpDetector();
  const proof = new CameraCycles();
  const counted: number[] = [];
  const interval = 1000 / fps;
  for (let i = -fps; i * interval <= 6 * period + 300; i++) {
    const t = i * interval;
    const time = 1000 + t;
    const phase = Math.max(0, Math.min(6, t / period));
    const elbowDeg = bottom + (165 - bottom) * (1 + Math.cos(2 * Math.PI * phase)) / 2;
    const snap = detector.update(makePlankPose({ elbowDeg }), time);
    proof.observe(snap, time);
    if (snap.state === 'COMPLETED_UP') counted.push(Math.round(phase));
  }
  console.log(fps + ' FPS, counted cycles:', counted);
  assert.deepEqual(counted, [1,2,3,4,5,6]);
  assert.equal(proof.cycles.length, 6);
  for (const [top, low, finish] of proof.cycles) {
    assert.ok(top[1] >= 139 && low[1] <= 110 && finish[1] >= 139);
    assert.ok(top[0] < low[0] && low[0] < finish[0]);
  }
}


// One bad sample cannot confirm a phase, even at the slowest target frame rate.
{
  const d = new PushUpDetector();
  const up = makePlankPose({ elbowDeg: 165 });
  const down = makePlankPose({ elbowDeg: 85 });
  feedFrames(d, up, 8, 0, 125);
  d.update(down, 1000);
  assert.equal(feedFrames(d, up, 5, 1125, 125).reps, 0);
  feedFrames(d, down, 4, 1750, 125);
  assert.equal(d.update(up, 2250).reps, 0);
  assert.equal(feedFrames(d, down, 3, 2375, 125).reps, 0);
  assert.equal(feedFrames(d, up, 5, 2750, 125).reps, 1);
}

// Brief turns at normal mobile frame rates, with weak but usable landmarks.
for (const fps of [10, 15, 24, 30]) {
  const d = new PushUpDetector();
  const evidence = new CameraCycles();
  let ms = 0;
  function step(angle: number) {
    const pose = makePlankPose({ elbowDeg: angle, vis: 0.32 });
    const snap = d.update(pose, ms);
    evidence.observe(snap, ms);
    ms += 1000 / fps;
  }
  for (let i = 0; i < fps; i++) step(146);
  for (let i = 0; i < 10; i++) {
    for (const angle of [137, 125, 115, 109, 104, 114, 125, 136, 141, 147]) step(angle);
    assert.equal(d.getSnapshot().reps, i + 1, 'Missed turn at ' + fps + ' FPS');
    assert.equal(evidence.cycles.length, i + 1);
  }
  console.log(fps + ' FPS: 10/10 short turns with 32% visibility');
}

// A partly cropped leg can still establish the body line, but cannot
// compensate for a missing arm or an unreliable hip.
{
  const detector = new PushUpDetector();
  const evidence = new CameraCycles();
  let time = 0;
  function sample(elbowDeg: number) {
    const pose = makePlankPose({ elbowDeg, vis: 0.25, hipSagY: 0.065, kneeBendY: -0.015 });
    pose[23].visibility = 0.20;
    pose[25].visibility = 0.20;
    pose[27].visibility = 0.08;
    return pose;
  }
  const start = sample(140);
  assert.equal(evaluatePoseVisibility(start).readyForTracking, true);
  assert.equal(isValidPushupPosition(start).bodyAlignmentAngle, 137);
  for (const joint of [13, 23, 25]) {
    const weak = sample(140);
    weak[joint].visibility -= 0.01;
    assert.equal(evaluatePoseVisibility(weak).readyForTracking, false);
    assert.equal(isValidPushupPosition(weak).valid, false);
  }
  for (const angle of [140, ...Array(5).fill([109,140]).flat()]) {
    for (let i = 0; i < 6; i++) {
      evidence.observe(detector.update(sample(angle), time), time);
      time += 80;
    }
  }
  assert.equal(detector.getSnapshot().reps, 5);
  assert.equal(evidence.cycles.length, 5);
  console.log('PASS: 5/5 with weak hip and knee, cropped ankle and shorter elbow travel');
}

// A pause or lens switch clears partial movement without erasing the set.
{
  const d = new PushUpDetector();
  const proof = new CameraCycles();
  let ms = 0;
  function hold(elbowDeg: number) {
    for (let i = 0; i < 8; i++) {
      proof.observe(d.update(makePlankPose({ elbowDeg }), ms), ms);
      ms += 80;
    }
  }
  hold(165);
  hold(85);
  hold(165);
  hold(85);
  assert.equal(d.getSnapshot().state, 'DOWN');
  proof.observe(d.pause(), ms);
  hold(165);
  assert.equal(d.getSnapshot().reps, 1);
  hold(85);
  hold(165);
  assert.equal(d.getSnapshot().reps, 2);
  assert.equal(proof.cycles.length, 2);
  assert.ok(proof.cycles[1][0][0] > 4 * 8 * 80);
  console.log('PASS: interrupted rep discarded, completed reps preserved');
}
