import { dateKey } from '../utils/indiaTime';
import { Schema, model } from 'mongoose';
import { z } from 'zod';

const DAY = 86400000;
const key = z.string().regex(/^[a-z0-9-]+$/);
const task = z.object({
  key,
  name: z.string().min(1),
  goal: z.string().min(1),
  metric: z.enum(['reps', 'best', 'sets']),
  target: z.number().int().positive(),
  xp: z.number().int().positive(),
});
export const planSchema = z
  .object({
    start: z.iso.date(),
    tasks: z.array(task).min(3),
    cycle: z.array(z.array(key).length(3)).min(1),
  })
  .refine((p) => {
    const keys = new Set(p.tasks.map((t) => t.key));
    return (
      keys.size === p.tasks.length &&
      p.cycle.every((day) => new Set(day).size === 3 && day.every((k) => keys.has(k)))
    );
  }, 'Each day needs three distinct tasks from the catalog');
export type MissionPlan = z.infer<typeof planSchema>;
type Task = z.infer<typeof task>;
const planModel = new Schema<MissionPlan & { _id: string }>({
  _id: String,
  start: { type: String, required: true, unique: true },
  tasks: [
    {
      _id: false,
      key: String,
      name: String,
      goal: String,
      metric: String,
      target: Number,
      xp: Number,
    },
  ],
  cycle: [[String]],
});
export const MissionSchedule = model('MissionSchedule', planModel);
const opener: Task[] = [
  {
    key: 'first',
    name: 'First move',
    goal: 'Do your first push-up',
    metric: 'reps',
    target: 1,
    xp: 10,
  },
  {
    key: 'pair',
    name: 'Quick pair',
    goal: 'Do 2 reps in one session',
    metric: 'best',
    target: 2,
    xp: 10,
  },
  {
    key: 'three',
    name: 'Triple start',
    goal: 'Complete 3 reps today',
    metric: 'reps',
    target: 3,
    xp: 10,
  },
  {
    key: 'four',
    name: 'Four strong',
    goal: 'Do 4 reps in one session',
    metric: 'best',
    target: 4,
    xp: 10,
  },
  {
    key: 'five',
    name: 'High five',
    goal: 'Complete 5 reps today',
    metric: 'reps',
    target: 5,
    xp: 10,
  },
];
const volume: Task[] = [
  {
    key: 'ten',
    name: 'Double digits',
    goal: 'Reach 10 reps today',
    metric: 'reps',
    target: 10,
    xp: 25,
  },
  {
    key: 'twelve',
    name: 'A dozen',
    goal: 'Reach 12 reps today',
    metric: 'reps',
    target: 12,
    xp: 25,
  },
  {
    key: 'fifteen',
    name: 'Steady pace',
    goal: 'Reach 15 reps today',
    metric: 'reps',
    target: 15,
    xp: 25,
  },
  {
    key: 'eight',
    name: 'Figure eight',
    goal: 'Reach 8 reps today',
    metric: 'reps',
    target: 8,
    xp: 25,
  },
  {
    key: 'twenty',
    name: 'Twenty strong',
    goal: 'Reach 20 reps today',
    metric: 'reps',
    target: 20,
    xp: 25,
  },
  {
    key: 'eighteen',
    name: 'Extra mile',
    goal: 'Reach 18 reps today',
    metric: 'reps',
    target: 18,
    xp: 25,
  },
];
const finish: Task[] = [
  {
    key: 'second',
    name: 'Second wind',
    goal: 'Save two sessions with reps',
    metric: 'sets',
    target: 2,
    xp: 40,
  },
  {
    key: 'solid',
    name: 'Solid set',
    goal: 'Do 8 reps in one session',
    metric: 'best',
    target: 8,
    xp: 40,
  },
  {
    key: 'rounds',
    name: 'Three rounds',
    goal: 'Save three sessions with reps',
    metric: 'sets',
    target: 3,
    xp: 40,
  },
  {
    key: 'power',
    name: 'Power set',
    goal: 'Do 10 reps in one session',
    metric: 'best',
    target: 10,
    xp: 40,
  },
  {
    key: 'focus',
    name: 'Stay focused',
    goal: 'Do 12 reps in one session',
    metric: 'best',
    target: 12,
    xp: 40,
  },
];
// Keep the original rewards for dates before rollout.
export const legacyPlan = planSchema.parse({
  start: '1970-01-01',
  tasks: [opener[0], volume[0], finish[0]],
  cycle: [['first', 'ten', 'second']],
});
export function rotation(start: string): MissionPlan {
  return planSchema.parse({
    start,
    tasks: [...opener, ...volume, ...finish],
    cycle: Array.from({ length: 30 }, (_, i) => [
      opener[i % 5]!.key,
      volume[i % 6]!.key,
      finish[(i + Math.floor(i / 5)) % 5]!.key,
    ]),
  });
}
export async function initializeMissions(now = new Date()) {
  await MissionSchedule.createIndexes();
  const plan = rotation(dateKey(+now));
  await MissionSchedule.updateOne({ _id: 'rotation-v1' }, { $setOnInsert: plan }, { upsert: true });
}
export async function missionPlans() {
  const rows = await MissionSchedule.find().sort({ start: 1 }).lean();
  return [legacyPlan, ...rows.map((row) => planSchema.parse(row))];
}
export function dailyMissions(plans: MissionPlan[], date: string) {
  const plan = plans.reduce((active, p) => (p.start <= date ? p : active), legacyPlan);
  const index = Math.floor((Date.parse(date) - Date.parse(plan.start)) / DAY) % plan.cycle.length;
  return plan.cycle[index]!.map((key) => plan.tasks.find((t) => t.key === key)!);
}
export function missionCountExpression(plans: MissionPlan[], start: Date) {
  return {
    $switch: {
      branches: Array.from({ length: 7 }, (_, i) => {
        const date = dateKey(+start + i * DAY);
        return {
          case: { $eq: ['$_id.day', date] },
          then: {
            $add: dailyMissions(plans, date).map((task) => ({
              $cond: [{ $gte: ['$' + task.metric, task.target] }, 1, 0],
            })),
          },
        };
      }),
      default: 0,
    },
  };
}
