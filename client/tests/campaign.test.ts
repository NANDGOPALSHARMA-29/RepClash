import { strict as assert } from 'node:assert';
import { CameraCycles } from '../src/lib/campaign';
import type { PushUpSnapshot } from '../src/lib/pushUpDetector';

const proof = new CameraCycles();
function frame(state: PushUpSnapshot['state'], angle: number, ms: number) {
  proof.observe({ state, elbowAngle: angle, postureArmed: true, postureValid: true,
    bodyAngle: 5, bodyAlignmentAngle: 175 } as PushUpSnapshot, ms);
}
frame('READY_UP',160,400);
frame('DOWN',95,600);
frame('COMPLETED_UP',155,900);
frame('READY_UP',155,1000);
frame('DOWN',90,1200);
frame('COMPLETED_UP',170,1500);
assert.equal(proof.cycles.length,2);
assert.equal(proof.cycles[1][0][0],900);
proof.observe({ postureValid: false } as PushUpSnapshot,1550);
frame('DOWN',90,1800);
frame('COMPLETED_UP',170,2100);
assert.equal(proof.cycles.length,2);
console.log('Campaign camera transitions passed');
