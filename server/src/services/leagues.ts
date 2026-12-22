import { INDIA_ZONE } from '../utils/indiaTime';
import { missionCountExpression, missionPlans, type MissionPlan } from './missions';
import { randomUUID } from 'node:crypto';
import { Types, type PipelineStage } from 'mongoose';
import { LeagueClock, LeagueResult } from '../models/League';
import { WorkoutSession } from '../models/WorkoutSession';
import { AchievementUnlock } from '../models/Achievement';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { tiers, rules, weekStart, WEEK, placement } from './leagueRules';

type Standing = {
  publicId: string;
  _id: Types.ObjectId;
  tier: number;
  rank: number;
  players: number;
  points: number;
  days: number;
  missions: number;
  wins: number;
  name: string;
};
const clockId = 'weekly';

// One row per active IST date before adding points. Extra sets and repeat wins cannot farm LP.
function standings(start: Date, now: Date, plans: MissionPlan[], tier?: number) {
  const end = new Date(+start + WEEK);
  const pipeline: PipelineStage[] = [
    {
      $match: {
        cameraCounted: true,
        reps: { $gt: 0 },
        duration: { $gt: 0 },
        completedAt: { $gte: start, $lt: end, $lte: now },
        createdAt: { $lt: end, $lte: now },
        $expr: {
          $and: [
            { $lte: ['$reps', { $multiply: ['$duration', 3] }] },
            {
              $gte: [
                { $subtract: ['$completedAt', '$startedAt'] },
                { $multiply: ['$duration', 1000] },
              ],
            },
            { $lte: ['$completedAt', { $add: ['$createdAt', 60000] }] },
          ],
        },
      },
    },
    {
      $group: {
        _id: {
          user: '$userId',
          day: {
            $dateToString: { date: '$completedAt', timezone: INDIA_ZONE, format: '%Y-%m-%d' },
          },
        },
        best: { $max: '$reps' },
        sets: { $sum: 1 },
        reps: { $sum: '$reps' },
        win: { $max: { $cond: ['$leagueWin', 1, 0] } },
      },
    },
    {
      $group: {
        _id: '$_id.user',
        days: { $sum: 1 },
        wins: { $sum: '$win' },
        missions: { $sum: missionCountExpression(plans, start) },
      },
    },
    {
      $lookup: {
        from: LeagueResult.collection.name,
        localField: '_id',
        foreignField: 'userId',
        pipeline: [
          { $match: { start: { $lt: start } } },
          { $sort: { start: -1 } },
          { $limit: 1 },
          { $project: { nextTier: 1 } },
        ],
        as: 'last',
      },
    },
    {
      $set: {
        tier: { $ifNull: [{ $first: '$last.nextTier' }, 0] },
        points: {
          $add: [
            { $multiply: ['$days', rules.active] },
            { $multiply: ['$missions', rules.mission] },
            { $multiply: ['$wins', rules.win] },
          ],
        },
      },
    },
  ];
  if (tier !== undefined) pipeline.push({ $match: { tier } });
  pipeline.push(
    {
      $lookup: {
        from: User.collection.name,
        localField: '_id',
        foreignField: '_id',
        pipeline: [{ $project: { name: 1, publicId: 1 } }],
        as: 'player',
      },
    },
    { $unwind: '$player' },
    {
      $project: {
        publicId: '$player.publicId',
        name: '$player.name',
        days: 1,
        missions: 1,
        wins: 1,
        points: 1,
        tier: 1,
      },
    },
    {
      $setWindowFields: {
        partitionBy: '$tier',
        sortBy: { points: -1 },
        output: {
          rank: { $rank: {} },
          players: { $count: {}, window: { documents: ['unbounded', 'unbounded'] } },
        },
      },
    },
    // Sort on computed rank so the stable ID ordering cannot split ties in the window.
    { $sort: { tier: 1, rank: 1, _id: 1 } },
  );
  return WorkoutSession.aggregate<Standing>(pipeline).allowDiskUse(true);
}

async function saveBatch(rows: Standing[], start: Date) {
  await LeagueResult.bulkWrite(
    rows.map(({ _id, tier, rank, points, players, days, missions, wins }) => {
      const nextTier = placement({ tier, rank, players, days });
      return {
        updateOne: {
          filter: { userId: _id, start },
          update: { $setOnInsert: { tier, rank, points, players, days, missions, wins, nextTier } },
          upsert: true,
        },
      };
    }),
  );
  await AchievementUnlock.bulkWrite(
    rows.map((row) => ({
      updateOne: {
        filter: { userId: row._id, key: tiers[row.tier]!.reward },
        update: { $setOnInsert: { unlockedAt: new Date(+start + WEEK) } },
        upsert: true,
      },
    })),
  );
}

// The clock advances only after all batches persist. A crashed worker can safely replay a week.
export async function rollSeasons(now = new Date()) {
  const current = weekStart(now);
  let clock = await LeagueClock.findById(clockId).lean();
  if (!clock) {
    await LeagueClock.updateOne(
      { _id: clockId },
      { $setOnInsert: { start: current } },
      { upsert: true },
    );
    clock = await LeagueClock.findById(clockId).orFail().lean();
  }
  // Align the old Monday UTC clock once. Do not reopen settled results.
  const aligned = weekStart(clock.start);
  if (+aligned !== +clock.start) {
    await LeagueClock.updateOne({ _id: clockId, start: clock.start }, { $set: { start: aligned } });
    clock = await LeagueClock.findById(clockId).orFail().lean();
  }
  while (clock.start < current) {
    const start: Date = clock.start,
      token = randomUUID();
    const lock = await LeagueClock.findOneAndUpdate(
      { _id: clockId, start, $or: [{ leaseUntil: null }, { leaseUntil: { $lt: new Date() } }] },
      { $set: { token, leaseUntil: new Date(Date.now() + 300000) } },
    );
    if (!lock) throw new AppError('Season results are being calculated. Refresh shortly.', 503);
    try {
      let batch: Standing[] = [];
      for await (const row of standings(start, now, await missionPlans()).cursor()) {
        batch.push(row);
        if (batch.length === 500) {
          await saveBatch(batch, start);
          batch = [];
          const renewed = await LeagueClock.updateOne(
            { _id: clockId, token },
            { $set: { leaseUntil: new Date(Date.now() + 300000) } },
          );
          if (!renewed.matchedCount) throw new AppError('League update in progress.', 503);
        }
      }
      if (batch.length) await saveBatch(batch, start);
      clock = await LeagueClock.findOneAndUpdate(
        { _id: clockId, token },
        { $set: { start: new Date(+start + WEEK) }, $unset: { leaseUntil: 1, token: 1 } },
        { returnDocument: 'after' },
      )
        .orFail()
        .lean();
    } catch (err) {
      await LeagueClock.updateOne({ _id: clockId, token }, { $unset: { leaseUntil: 1, token: 1 } });
      throw err;
    }
  }
  return current;
}

export async function leagueBoard(userId: Types.ObjectId, selected?: number, now = new Date()) {
  const start = await rollSeasons(now);
  const previous = await LeagueResult.findOne({ userId, start: { $lt: start } })
    .sort({ start: -1 })
    .select('-_id -userId -__v')
    .lean();
  const myTier = previous?.nextTier ?? 0;
  const tier = selected ?? myTier;
  if (!Number.isInteger(tier) || !tiers[tier]) throw new AppError('Unknown league', 400);
  const rows = (await standings(start, now, await missionPlans(), tier)
    .append({ $facet: { top: [{ $limit: 50 }], me: [{ $match: { _id: userId } }] } })
    .exec()) as unknown as { top: Standing[]; me: Standing[] }[];
  const { top, me } = rows[0]!;
  const players = top[0]?.players ?? 0;
  if (me[0] && !top.some((row) => row._id.equals(userId))) top.push(me[0]);
  const leaders = top.map((row) => ({
    id: row.publicId,
    rank: row.rank,
    name: row.name,
    points: row.points,
    days: row.days,
    missions: row.missions,
    wins: row.wins,
    self: row._id.equals(userId),
    movement: placement(row) - tier,
  }));
  return {
    start,
    end: new Date(+start + WEEK),
    previous,
    tier,
    myTier,
    tiers,
    rules,
    players,
    leaders,
  };
}
export async function startLeagues() {
  await LeagueResult.createIndexes();
  // Another replica may already be closing the week during startup.
  const tick = async () => {
    try {
      await rollSeasons();
    } catch (err) {
      if (!(err instanceof AppError && err.statusCode === 503))
        console.error('Weekly league update failed', err);
    }
  };
  await tick();
  const timer = setInterval(() => void tick(), 60000);
  timer.unref();
  return timer;
}
