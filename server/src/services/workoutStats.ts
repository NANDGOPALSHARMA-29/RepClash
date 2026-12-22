import type { Types } from 'mongoose';
import { WorkoutSession } from '../models/WorkoutSession';
import { dateKey, DAY, INDIA_ZONE } from '../utils/indiaTime';
import { dailyMissions, missionPlans } from './missions';

export function dailyWorkouts(userId: Types.ObjectId) {
  return WorkoutSession.aggregate<{
    sets: number;
    best: number;
    _id: string;
    reps: number;
    sessions: number;
  }>([
    { $match: { userId } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt', timezone: INDIA_ZONE } },
        reps: { $sum: '$reps' },
        sessions: { $sum: 1 },
        camera: { $sum: { $cond: ['$cameraCounted', 1, 0] } },
        wins: { $sum: { $cond: ['$ghostWin', 1, 0] } },
        mornings: {
          $addToSet: {
            $cond: [
              {
                $and: [
                  { $gt: ['$reps', 0] },
                  { $gte: [{ $hour: { date: '$completedAt', timezone: INDIA_ZONE } }, 5] },
                  { $lt: [{ $hour: { date: '$completedAt', timezone: INDIA_ZONE } }, 12] },
                ],
              },
              { $dateToString: { date: '$completedAt', format: '%Y-%m-%d', timezone: INDIA_ZONE } },
              null,
            ],
          },
        },
        sets: { $sum: { $cond: [{ $gt: ['$reps', 0] }, 1, 0] } },
        best: { $max: '$reps' },
      },
    },
    { $sort: { _id: -1 } },
  ]);
}

type Days = Awaited<ReturnType<typeof dailyWorkouts>>;

export function workoutTotals(daily: Days, now: number) {
  const todayKey = dateKey(now);
  // Compute current streak ending today or yesterday.
  const daySet = new Set(daily.filter((d) => d.reps > 0).map((d) => d._id));
  let currentStreak = 0;
  let cursor = daySet.has(todayKey) ? now : now - DAY;
  while (daySet.has(dateKey(cursor))) {
    currentStreak++;
    cursor -= DAY;
  }

  return {
    currentStreak,
    lifetimeReps: daily.reduce((sum, d) => sum + d.reps, 0),
    lifetimeSessions: daily.reduce((sum, d) => sum + d.sessions, 0),
  };
}

export async function publicStats(userId: Types.ObjectId) {
  const [days, plans] = await Promise.all([dailyWorkouts(userId), missionPlans()]);
  const now = Date.now();
  const today = dateKey(now);
  const start = dateKey(now - 6 * DAY);
  let weeklyReps = 0,
    best = 0,
    missionXp = 0;
  for (const day of days) {
    if (!day.reps) continue;
    best = Math.max(best, day.best);
    if (day._id >= start && day._id <= today) weeklyReps += day.reps;
    for (const task of dailyMissions(plans, day._id)) {
      if (day[task.metric] >= task.target) missionXp += task.xp;
    }
  }
  return { ...workoutTotals(days, now), best, weeklyReps, missionXp };
}
