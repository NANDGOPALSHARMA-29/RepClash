import { equipmentSchema } from '../models/Achievement';
import { Router } from 'express';
import {
  weeklyLeaderboard,
  equipRewards,
  createWorkout,
  deleteWorkout,
  getWorkoutById,
  getWorkoutStats,
  listWorkouts,
} from '../controllers/workoutController';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createWorkoutSchema } from '../validators/workoutValidators';

export const workoutRouter = Router();

workoutRouter.use(requireAuth);
workoutRouter.patch('/equipment', validateBody(equipmentSchema), equipRewards);

workoutRouter.post('/', validateBody(createWorkoutSchema), createWorkout);
workoutRouter.get('/', listWorkouts);
workoutRouter.get('/stats', getWorkoutStats);
workoutRouter.get('/leaderboard', weeklyLeaderboard);
workoutRouter.get('/:id', getWorkoutById);
workoutRouter.delete('/:id', deleteWorkout);
