import { model, Schema } from 'mongoose';

// Stable numeric IDs are also the journey order. Only the six content fields
// needed to preview a world are sent with the map.
export const CampaignChapter = model('CampaignChapter', new Schema({
  _id: { type: Number, required: true },
  title: String, environment: String, intro: String, image: String, color: String,
  boss: String, reward: String, xp: Number,
}, { timestamps: true }));

export const CampaignLevel = model('CampaignLevel', new Schema({
  _id: { type: Number, required: true },
  chapter: { type: Number, ref: 'CampaignChapter', required: true, index: true },
  title: String, intro: String, x: Number, boss: Boolean, xp: Number,
}, { timestamps: true }));

export const CampaignChallenge = model('CampaignChallenge', new Schema({
  _id: { type: Number, required: true },
  level: { type: Number, ref: 'CampaignLevel', required: true, index: true },
  title: String, story: String, tier: String, boss: Boolean,
  percent: { type: Number, required: true }, xp: { type: Number, required: true },
}, { timestamps: true }));

// Sequential challenges form a contiguous prefix. One atomic write advances
// the cursor, consumes the attempt, and credits XP and cosmetics together.
export const Journey = model('UserCampaignProgress', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  done: { type: Number, default: 0, required: true },
  xp: { type: Number, default: 0, required: true },
  baseline: { type: Number, required: true },
  target: { type: Number, default: 0, required: true },
  credit: { type: Number, default: 0, required: true },
  successes: { type: Number, default: 0, required: true },
  struggles: { type: Number, default: 0, required: true },
  restUntil: Date,
  attempt: String, issued: Date,
  receipt: new Schema({
    pendingHistory: Boolean, workoutId: { type: Schema.Types.ObjectId, ref: 'WorkoutSession' },
    clientSessionId: String, reps: Number, duration: Number, startedAt: Date,
    completedAt: Date, campaignQuest: Number, xp: Number, finished: Boolean,
  }, { _id: false }),
  unlocked: [Number], claimed: [Number], portrait: Number,
  targets: [Number],
}, { timestamps: true }));
