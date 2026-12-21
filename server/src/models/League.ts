import { Schema, model } from 'mongoose';
export const LeagueClock = model(
  'LeagueClock',
  new Schema({
    _id: { type: String, required: true },
    start: { type: Date, required: true },
    leaseUntil: Date,
    token: String,
  }),
);
const resultSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
  start: { type: Date, required: true },
  tier: { type: Number, required: true },
  nextTier: { type: Number, required: true },
  rank: { type: Number, required: true },
  players: { type: Number, required: true },
  points: { type: Number, required: true },
  days: Number,
  missions: Number,
  wins: Number,
});
resultSchema.index({ userId: 1, start: -1 }, { unique: true });
resultSchema.index({ start: 1, tier: 1, rank: 1 });
export const LeagueResult = model('LeagueResult', resultSchema);
