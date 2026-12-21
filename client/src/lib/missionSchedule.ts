import type { Day } from './playerProgress';
export type Mission = {
  key: string;
  name: string;
  goal: string;
  metric: 'reps' | 'best' | 'sets';
  target: number;
  xp: number;
};
export type MissionPlan = { start: string; tasks: Mission[]; cycle: string[][] };
const storageKey = 'rep-clash:mission-plans:v1';
export function cachePlans(plans: MissionPlan[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(plans));
  } catch {
    /* Offline storage is optional. */
  }
}
export function cachedPlans(): MissionPlan[] {
  try {
    const plans = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (
      Array.isArray(plans) &&
      plans.every((p) => Array.isArray(p?.tasks) && Array.isArray(p?.cycle) && p.cycle.length)
    )
      return plans;
  } catch {
    /* Load again on reconnect. */
  }
  return [];
}
export function scheduleFor(plans: MissionPlan[], date: string, day?: Day) {
  const plan = plans.findLast((p) => p.start <= date);
  if (!plan) return { tasks: [], number: 0, length: 0 };
  const length = plan.cycle.length;
  const index = Math.floor((Date.parse(date) - Date.parse(plan.start)) / 86400000) % length;
  const tasks = plan.cycle[index]!.flatMap((key) => {
    const task = plan.tasks.find((t) => t.key === key);
    if (!task) return [];
    const value = day?.[task.metric] ?? 0;
    return [{ ...task, value, done: value >= task.target }];
  });
  return { tasks, number: index + 1, length };
}
