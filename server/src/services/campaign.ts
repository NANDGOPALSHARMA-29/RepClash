import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Journey, CampaignChallenge, CampaignLevel, CampaignChapter } from '../models/Campaign';
import { WorkoutSession } from '../models/WorkoutSession';
import { DAY, dateKey, dayStart } from '../utils/indiaTime';
import { AppError } from '../utils/AppError';

export const total = 250;
type State = InstanceType<typeof Journey>;
const cap = (value: number) => Math.min(20, Math.max(1, value));
export const currentLevel = (done: number) => Math.min(50, Math.floor(done / 5) + 1);
export function estimate(reps: number[]) {
  if (reps.length < 3) return 0;
  const sorted = [...reps].sort((a,b) => a-b);
  return cap(Math.floor(sorted[Math.floor(sorted.length / 2)]! * 0.8));
}

export function targetFor(baseline: number, percent: number, last?: number) {
  return Math.min(Math.ceil(cap(baseline) * percent / 100), (last ?? 20) + 1);
}

export async function progress(userId: string) {
  const existing = await Journey.findOne({ userId });
  if (existing) {
    // Repair an interrupted history write before a new attempt can replace it.
    if (existing.receipt?.pendingHistory) await record(existing);
    return existing;
  }
  const now = Date.now();
  const history = await WorkoutSession.find({
    userId, cameraCounted: true, reps: { $gt: 0 }, duration: { $gt: 0 },
    completedAt: { $gte: new Date(now - 42 * DAY), $lte: new Date(now) },
    $expr: { $lte: ['$reps', { $multiply: ['$duration', 3] }] },
  }).sort({ completedAt: -1 }).limit(7).select('reps completedAt').lean();
  const baseline = estimate(history.map(s => s.reps));
  return Journey.findOneAndUpdate({ userId }, {
    $setOnInsert: { baseline, userId },
  }, { upsert: true, returnDocument: 'after' }).orFail();
}

// Derive the gate from the last verified finish. This also supersedes legacy
// two-day locks on calibration and on individual challenges without a reset.
export function nextLevelUnlock(done: number, completedAt: Date | null | undefined, now = Date.now()) {
  if (!completedAt || done === 0 || done >= total || done % 5 !== 0) return null;
  const midnight = dayStart(dateKey(+completedAt)) + DAY;
  return midnight > now ? new Date(midnight) : null;
}

export function view(p: State) {
  return {
    done: p.done, xp: p.xp, calibration: !p.baseline, credit: p.credit,
    restUntil: nextLevelUnlock(p.done, p.receipt?.finished ? p.receipt.completedAt : undefined),
    unlocked: p.unlocked, claimed: p.claimed, portrait: p.portrait,
    level: currentLevel(p.done), world: Math.min(10, 1 + Math.floor(p.done / 25)),
  };
}

export function goal(p: State, task: { _id: number; percent: number }) {
  if (task._id <= p.done) return p.targets[task._id - 1];
  if (!p.baseline) return null;
  if (task._id === p.done + 1 && p.target) return p.target;
  return targetFor(p.baseline, task.percent, p.targets.at(-1));
}

export async function start(userId: string, id: number) {
  const p = await progress(userId);
  if (p.done >= total || id !== (p.baseline ? p.done + 1 : 0))
    throw new AppError('This challenge is locked. Refresh your journey.', 409);
  if (view(p).restUntil) throw new AppError('The next level opens at midnight IST.', 409);
  const task = await CampaignChallenge.findById(p.done + 1).orFail();
  const target = p.baseline ? goal(p, task)! : 3;
  const attempt = randomUUID();
  const changed = await Journey.updateOne({ _id: p.id, __v: p.__v }, {
    $set: { attempt, issued: new Date(), target }, $inc: { __v: 1 },
  });
  if (!changed.modifiedCount) throw new AppError('Journey changed. Please refresh.', 409);
  return { attempt, name: id ? task.title : 'Calibration', remaining: target - p.credit, id };
}

// Only detector-confirmed transitions leave the device. No video or landmarks.
// Each tuple is elapsed milliseconds, elbow, horizontal angle and hip alignment.
const frame = z.tuple([z.number().int().nonnegative(), z.number().min(0).max(180),
  z.number().min(0).max(45), z.number().min(137).max(180)]);
export const completion = z.object({
  attempt: z.string().uuid(), duration: z.number().int().min(0).max(3600),
  cycles: z.array(z.tuple([frame, frame, frame])).min(1).max(20),
  effort: z.enum(['comfortable', 'steady', 'tired']),
}).strict();
type Evidence = z.infer<typeof completion>;

export function verify(input: Evidence, elapsed: number, remaining: number) {
  const { cycles, duration } = input;
  if (elapsed > 3600000 || duration * 1000 > elapsed + 1000 || cycles.length > remaining)
    throw new AppError('Session expired or target changed. Reopen the challenge.', 409);
  let previous = -1;
  for (const [top, bottom, finish] of cycles) {
    // Match the client detector limits for confirmed top / bottom / top samples.
    if (top[1] < 139 || bottom[1] > 110 || finish[1] < 139 ||
        top[0] < previous || bottom[0] <= top[0] || finish[0] <= bottom[0] ||
        finish[0] - previous < 250 || finish[0] > (duration + 1) * 1000 ||
        finish[0] > elapsed + 250) throw new AppError('Invalid camera movement sequence', 400);
    previous = finish[0];
  }
  return cycles.length;
}

export function adapt(p: Pick<State,'baseline'|'struggles'|'successes'>, effort: Evidence['effort'], partial: boolean) {
  const struggling = partial || effort === 'tired';
  let struggles = struggling ? p.struggles + 1 : 0;
  let successes = !struggling && effort === 'comfortable' ? p.successes + 1 : 0;
  let baseline = p.baseline;
  if (struggles >= 2) { baseline = cap(baseline - 1); struggles = 0; }
  if (successes >= 3) { baseline = cap(baseline + 1); successes = 0; }
  return { baseline, successes, struggles };
}

// Idempotent history projection for standalone MongoDB as well as replica sets.
// The receipt is committed with progress before the workout is materialized.
async function record(p: State) {
  const r = p.receipt!;
  const key = { userId: p.userId, clientSessionId: r.clientSessionId };
  let workoutId = r.workoutId?.toString();
  if (r.pendingHistory) {
    const workout = await WorkoutSession.findOneAndUpdate(key, { $setOnInsert: {
      ...key, cameraCounted: true, reps: r.reps, duration: r.duration, campaignQuest: r.campaignQuest,
      clearedLevel: r.finished && p.done > 0 && p.done % 5 === 0 ? p.done / 5 : undefined,
      startedAt: r.startedAt, completedAt: r.completedAt,
    } }, { upsert: true, returnDocument: 'after' }).orFail();
    workoutId = workout.id;
    await Journey.updateOne({ _id: p._id, 'receipt.clientSessionId': r.clientSessionId },
      { $set: { 'receipt.pendingHistory': false, 'receipt.workoutId': workout._id } });
  } else if (!workoutId) {
    // Old receipts predate the flag. Replaying one must not restore deleted history.
    workoutId = (await WorkoutSession.findOne(key).select('_id'))?.id;
  }
  return { workoutId, finished: r.finished, xp: r.xp,
    calibration: r.campaignQuest === 0, done: p.done, credit: p.credit };
}

export async function complete(userId: string, input: Evidence) {
  const p = await Journey.findOne({ userId });
  const key = 'journey-' + input.attempt;
  if (p?.receipt?.clientSessionId === key) return record(p);
  if (!p || p.attempt !== input.attempt || !p.issued || p.done >= total)
    throw new AppError('No matching camera session. Reopen this challenge.', 409);
  const now = Date.now();
  const reps = verify(input, now - +p.issued, p.target - p.credit);
  const calibration = !p.baseline;
  const id = calibration ? 0 : p.done + 1;
  const finished = !calibration && p.credit + reps === p.target;
  let xp = 0;
  const rewards: number[] = [];
  if (finished) {
    const task = await CampaignChallenge.findById(id).orFail();
    xp = task.xp;
    if (id % 5 === 0) xp += (await CampaignLevel.findById(task.level).orFail()).xp!;
    if (id % 25 === 0) {
      xp += (await CampaignChapter.findById(id / 25).orFail()).xp!;
      rewards.push(id / 25);
    }
    if (id === total) { xp += 500; rewards.push(11); }
  }
  const adjustment = calibration
    ? { baseline: cap(reps - Number(input.effort === 'tired')) }
    : adapt(p, input.effort, !finished);
  const updated = await Journey.findOneAndUpdate({ _id: p.id, attempt: input.attempt, __v: p.__v }, {
    $set: {
      ...adjustment, credit: finished || calibration ? 0 : p.credit + reps,
      ...(rewards.length ? { portrait: id / 25 } : {}),
      target: finished || calibration ? 0 : p.target,
      receipt: { pendingHistory: true, clientSessionId: key, finished, xp, reps, duration: input.duration,
        startedAt: new Date(now - input.duration * 1000), completedAt: new Date(now), campaignQuest: id },
    },
    $unset: { attempt: 1, issued: 1, restUntil: 1 },
    $inc: { __v: 1, xp, done: Number(finished) },
    ...(finished ? { $push: { targets: p.target } } : {}),
    ...(rewards.length ? { $addToSet: { unlocked: { $each: rewards }, claimed: id / 25 } } : {}),
  }, { returnDocument: 'after' });
  if (!updated) throw new AppError('Session already processed. Refresh your journey.', 409);
  return record(updated);
}
