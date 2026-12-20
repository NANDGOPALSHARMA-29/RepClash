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
  const { clientSessionId, reps, duration, startedAt, completedAt } = req.body;

  // Idempotency check: return existing session instead of duplicating.
  const existing = await WorkoutSession.findOne({ userId, clientSessionId });
  if (existing) {
    res.status(200).json({ workout: toWorkoutDTO(existing), duplicate: true });
    return;
  }

  const workout = await WorkoutSession.create({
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

  const from = typeof req.query.from === 'string' ? new Date(req.query.from) : null;
  const to = typeof req.query.to === 'string' ? new Date(req.query.to) : null;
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

  const [totals] = await WorkoutSession.aggregate<{
    lifetimeReps: number;
    lifetimeSessions: number;
  }>([
    { $match: { userId } },
    {
      $group: {
        _id: null,
        lifetimeReps: { $sum: '$reps' },
        lifetimeSessions: { $sum: 1 },
      },
    },
  ]);

  const daily = await WorkoutSession.aggregate<{
    _id: string;
    reps: number;
    sessions: number;
  }>([
    { $match: { userId } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt' } },
        reps: { $sum: '$reps' },
        sessions: { $sum: 1 },
      },
    },
    { $sort: { _id: -1 } },
  ]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayEntry = daily.find((d) => d._id === todayKey);

  // Compute current streak ending today or yesterday.
  const daySet = new Set(daily.filter((d) => d.reps > 0).map((d) => d._id));
  let currentStreak = 0;
  const cursor = new Date();
  if (!daySet.has(cursor.toISOString().slice(0, 10))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (daySet.has(cursor.toISOString().slice(0, 10))) {
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const WEEK_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailyMap = new Map(daily.map((d) => [d._id, d]));
  const weeklyActivity = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const entry = dailyMap.get(key);
    return {
      date: key,
      label: WEEK_LABELS[d.getUTCDay()] ?? '',
      reps: entry?.reps ?? 0,
      sessions: entry?.sessions ?? 0,
    };
  });

  res.status(200).json({
    todayReps: todayEntry?.reps ?? 0,
    todaySessions: todayEntry?.sessions ?? 0,
    lifetimeReps: totals?.lifetimeReps ?? 0,
    lifetimeSessions: totals?.lifetimeSessions ?? 0,
    currentStreak,
    weeklyActivity,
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
