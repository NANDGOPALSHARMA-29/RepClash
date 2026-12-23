import { morningDate } from '../utils/indiaTime';
import { Schema, model, type Document, type Types } from 'mongoose';

export interface WorkoutSessionDocument extends Document<Types.ObjectId> {
  userId: Types.ObjectId;
  clientSessionId: string;
  campaignQuest?: number;
  clearedLevel?: number;
  cameraCounted?: boolean;

  leagueWin?: boolean;
  ghostWin?: boolean;
  reps: number;
  duration: number; // seconds
  startedAt: Date;
  completedAt: Date;
  createdAt: Date;
}

const workoutSessionSchema = new Schema<WorkoutSessionDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    clientSessionId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
    },
    campaignQuest: Number,
    clearedLevel: Number,
    cameraCounted: Boolean,

    leagueWin: Boolean,
    ghostWin: Boolean,
    reps: {
      type: Number,
      required: true,
      min: 0,
      max: 100000,
    },
    duration: {
      type: Number,
      required: true,
      min: 0,
      max: 86400,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    completedAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

workoutSessionSchema.index({ userId: 1, completedAt: -1 });
workoutSessionSchema.index({ userId: 1, completedAt: 1, _id: 1 });
workoutSessionSchema.index({ userId: 1, reps: -1, duration: 1 });
workoutSessionSchema.index({ cameraCounted: 1, completedAt: 1 });
// Prevent duplicate uploads of the same client-generated session per user.
workoutSessionSchema.index({ userId: 1, clientSessionId: 1 }, { unique: true });

export const WorkoutSession = model<WorkoutSessionDocument>('WorkoutSession', workoutSessionSchema);

export function toWorkoutDTO(doc: WorkoutSessionDocument) {
  return {
    id: doc._id.toString(),
    clientSessionId: doc.clientSessionId,
    campaignQuest: doc.campaignQuest,
    cameraCounted: doc.cameraCounted,
    morningDate: doc.reps > 0 ? morningDate(+doc.completedAt) : undefined,
    ghostWin: doc.ghostWin,
    reps: doc.reps,
    duration: doc.duration,
    startedAt: doc.startedAt.toISOString(),
    completedAt: doc.completedAt.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}
