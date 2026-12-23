import { battleHistory } from '../models/Battle';
import { MATCH_DURATION_SECONDS } from '../services/combatRules';
import { portraitsFor } from '../services/portraits';
import { dailyWorkouts, workoutTotals } from '../services/workoutStats';
import { dateKey, dayStart, DAY, indiaDate } from '../utils/indiaTime';
import { missionPlans } from '../services/missions';
import { getAchievements, equip } from '../services/achievements';
import { leagueBoard } from '../services/leagues';
import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import { WorkoutSession, toWorkoutDTO } from '../models/WorkoutSession';
import { AppError } from '../utils/AppError';
import type { CreateWorkoutInput } from '../validators/workoutValidators';

function getUserId(req: Request): Types.ObjectId {
  if (!req.user) {
    throw new AppError('Authentication required', 401);
  }
  return new Types.ObjectId(req.user.id);
}

export async function createWorkout(
  req: Request<Record<string, never>, unknown, CreateWorkoutInput>,
  res: Response,
): Promise<void> {
  const userId = getUserId(req);
  // The cookie may have changed in a different tab during an offline upload.
  // Only the authenticated session determines where the workout is written.
  if (req.body.ownerId && !userId.equals(req.body.ownerId))
    throw new AppError('Account changed. Sign back in to sync this workout.', 409);
  const { clientSessionId, reps, duration, startedAt, completedAt } = req.body;

  // Idempotency check: return existing session instead of duplicating.
  const existing = await WorkoutSession.findOne({ userId, clientSessionId });
  if (existing) {
    res.status(200).json({ workout: toWorkoutDTO(existing), duplicate: true });
    return;
  }

  const { cameraCounted, ghostTarget } = req.body;
  const ghostWin = !!(
    ghostTarget &&
    duration === ghostTarget.duration &&
    reps > ghostTarget.reps &&
    (await WorkoutSession.exists({
      userId,
      reps: ghostTarget.reps,
      duration,
      completedAt: { $lte: new Date(startedAt) },
    }))
  );
  const personalBest = ghostWin
    ? await WorkoutSession.findOne({
        userId,
        duration: { $gt: 0 },
        reps: { $gt: 0 },
        completedAt: { $lte: new Date(startedAt) },
      })
        .sort({ reps: -1, duration: 1 })
        .select('reps duration')
        .lean()
    : null;
  const workout = await WorkoutSession.create({
    leagueWin: !!(
      ghostWin &&
      personalBest &&
      personalBest.reps === ghostTarget?.reps &&
      personalBest.duration === duration
    ),
    cameraCounted: !!cameraCounted && reps > 0,
    ghostWin,
    userId,
    clientSessionId,
    reps,
    duration,
    startedAt: new Date(startedAt),
    completedAt: new Date(completedAt),
  });

  res.status(201).json({ workout: toWorkoutDTO(workout), duplicate: false });
}

export async function listWorkouts(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const filter: Record<string, unknown> = { userId };

  const boundary = (value: unknown, end = false) => {
    if (typeof value !== 'string') return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(dayStart(value) + (end ? DAY - 1 : 0));
    return new Date(value);
  };
  const from = boundary(req.query.from);
  const to = boundary(req.query.to, true);
  if ((from && !Number.isNaN(from.getTime())) || (to && !Number.isNaN(to.getTime()))) {
    const range: Record<string, Date> = {};
    if (from && !Number.isNaN(from.getTime())) range.$gte = from;
    if (to && !Number.isNaN(to.getTime())) range.$lte = to;
    filter.completedAt = range;
  }

  const workouts = await WorkoutSession.find(filter).sort({ completedAt: -1 }).limit(200);
  res.status(200).json({ workouts: workouts.map(toWorkoutDTO) });
}

export async function getWorkoutStats(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);

  const ghost = await WorkoutSession.findOne({ userId, reps: { $gt: 0 }, duration: { $gt: 0 } })
    .sort({ reps: -1, duration: 1 })
    .select('reps duration -_id')
    .lean();
  const daily = await dailyWorkouts(userId);
  const plans = await missionPlans();
  const now = Date.now();
  const todayKey = dateKey(now);
  const todayEntry = daily.find((d) => d._id === todayKey);

  const WEEK_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailyMap = new Map(daily.map((d) => [d._id, d]));
  const weeklyActivity = Array.from({ length: 7 }, (_, i) => {
    const time = now - (6 - i) * DAY;
    const key = dateKey(time);
    const entry = dailyMap.get(key);
    return {
      date: key,
      label: WEEK_LABELS[indiaDate(time).getUTCDay()] ?? '',
      reps: entry?.reps ?? 0,
      sessions: entry?.sessions ?? 0,
    };
  });

  const portrait = (await portraitsFor([userId])).get(String(userId));
  res.status(200).json({
    todayReps: todayEntry?.reps ?? 0,
    todaySessions: todayEntry?.sessions ?? 0,
    missionPlans: plans,
    achievements: await getAchievements(userId, daily, todayKey, plans),
    ...workoutTotals(daily, now),
    combat: { duration: MATCH_DURATION_SECONDS, ...(await battleHistory(String(userId))) },
    weeklyActivity,
    portrait,
    days: daily,
    ghost,
  });
}

export async function getWorkoutById(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const id = String(req.params.id ?? '');
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid workout ID', 400);
  }

  const workout = await WorkoutSession.findOne({ _id: id, userId });
  if (!workout) {
    throw new AppError('Workout not found', 404);
  }

  res.status(200).json({ workout: toWorkoutDTO(workout) });
}

export async function deleteWorkout(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const id = String(req.params.id ?? '');
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid workout ID', 400);
  }

  const deleted = await WorkoutSession.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw new AppError('Workout not found', 404);
  }

  res.status(200).json({ message: 'Workout deleted' });
}

export async function weeklyLeaderboard(req: Request, res: Response) {
  const tier = req.query.tier === undefined ? undefined : Number(req.query.tier);
  res.json(await leagueBoard(getUserId(req), tier));
}

export async function equipRewards(req: Request, res: Response) {
  res.json({ equipment: await equip(getUserId(req), req.body) });
}
