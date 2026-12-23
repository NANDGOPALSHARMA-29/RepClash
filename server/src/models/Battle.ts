import { Schema, model } from 'mongoose';
const schema = new Schema(
  {
    _id: { type: String, required: true },
    players: { type: [String], required: true },
    names: [String],
    status: { type: String, enum: ['open', 'ended', 'void'], required: true },
    start: Number,
    end: Number,
    finished: Number,
    scores: [Number],
    xp: [Number],
    disconnects: [Number],
    winner: Number,
    reason: String,
    expires: Date,
  },
  { timestamps: true },
);
schema.index({ players: 1, status: 1, finished: -1 });
schema.index({ status: 1 });
schema.index({ expires: 1 }, { expireAfterSeconds: 0 });
export const Battle = model('Battle', schema);
export async function initializeBattles() {
  await Battle.createIndexes();
  await Battle.updateMany(
    { status: 'open' },
    { $set: { status: 'void', reason: 'restart', expires: new Date(Date.now() + 86400000) } },
  );
}

export async function battleHistory(id: string) {
  const stats = {
    total: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    best: 0,
    reps: 0,
    streak: 0,
    xp: 0,
    winRate: 0,
  };
  type Recent = {
    id: string;
    opponent: string;
    score: number;
    against: number;
    result: 'Win' | 'Draw' | 'Loss';
    xp: number;
    finished: number;
    reason: string;
  };
  // Bound the response even for long-time players. Only five individual rows
  // cross the database connection; the full history stays in MongoDB.
  const [history] = await Battle.aggregate<{ totals: (typeof stats)[]; recent: Recent[] }>([
    { $match: { players: id, status: 'ended' } },
    { $sort: { finished: -1 } },
    { $set: { seat: { $indexOfArray: ['$players', id] } } },
    {
      $project: {
        finished: 1,
        reason: 1,
        won: { $eq: ['$winner', '$seat'] },
        draw: { $eq: ['$winner', -1] },
        score: { $arrayElemAt: ['$scores', '$seat'] },
        xp: { $arrayElemAt: ['$xp', '$seat'] },
        opponent: { $arrayElemAt: ['$names', { $subtract: [1, '$seat'] }] },
        against: { $arrayElemAt: ['$scores', { $subtract: [1, '$seat'] }] },
      },
    },
    {
      $facet: {
        recent: [
          { $limit: 5 },
          {
            $project: {
              _id: 0,
              id: '$_id',
              finished: 1,
              reason: 1,
              score: 1,
              against: 1,
              xp: 1,
              opponent: 1,
              result: { $cond: ['$won', 'Win', { $cond: ['$draw', 'Draw', 'Loss'] }] },
            },
          },
        ],
        totals: [
          // In newest-first order only the initial winning run has zero non-wins.
          {
            $setWindowFields: {
              sortBy: { finished: -1 },
              output: {
                breaks: {
                  $sum: { $cond: ['$won', 0, 1] },
                  window: { documents: ['unbounded', 'current'] },
                },
              },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              wins: { $sum: { $cond: ['$won', 1, 0] } },
              draws: { $sum: { $cond: ['$draw', 1, 0] } },
              streak: { $sum: { $cond: [{ $eq: ['$breaks', 0] }, 1, 0] } },
              best: { $max: '$score' },
              xp: { $sum: '$xp' },
              reps: { $sum: '$score' },
            },
          },
          { $unset: '_id' },
        ],
      },
    },
  ]);
  Object.assign(stats, history?.totals[0]);
  stats.losses = stats.total - stats.wins - stats.draws;
  stats.winRate = Math.round((100 * stats.wins) / (stats.total || 1));
  return { stats, recent: history?.recent ?? [] };
}
