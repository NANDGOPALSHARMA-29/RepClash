import { battleHistory } from '../models/Battle';
import { Router, type RequestHandler } from 'express';
import { Types } from 'mongoose';
import { requireAuth } from '../middleware/auth';
import { User } from '../models/User';
import { Follow } from '../models/Follow';
import { AchievementUnlock } from '../models/Achievement';
import { catalog } from '../services/achievements';
import { publicStats } from '../services/workoutStats';
import { portraitsFor } from '../services/portraits';
import { AppError } from '../utils/AppError';

export const playerRouter = Router();
playerRouter.use(requireAuth, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

function objectId(raw: unknown) {
  if (typeof raw !== 'string' || !/^[a-f\d]{24}$/i.test(raw))
    throw new AppError('Invalid player or cursor', 400);
  return new Types.ObjectId(raw);
}
const limit = 25;
function before(cursor: unknown) {
  return cursor === undefined ? {} : { _id: { $lt: objectId(cursor) } };
}
function page<T extends { _id: Types.ObjectId }>(rows: T[]) {
  return {
    rows: rows.slice(0, limit),
    next: rows.length > limit ? rows[limit - 1]!._id.toString() : null,
  };
}
async function findPlayer(raw: unknown) {
  const publicId = objectId(raw).toHexString();
  const player = await User.findOne({ publicId }).select('name publicId equipment').lean();
  if (!player) throw new AppError('Player not found', 404);
  return player;
}
function summary(user: { publicId: string; name: string }) {
  return { id: user.publicId, name: user.name };
}

playerRouter.get('/', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (query.length < 2 || query.length > 80) throw new AppError('Enter 2 to 80 characters', 400);
  const escaped = query.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const cursor = req.query.cursor;
  const rows = await User.find({
    ...(cursor === undefined ? {} : { publicId: { $lt: objectId(cursor).toHexString() } }),
    searchName: new RegExp('^' + escaped.toLowerCase()),
  })
    .where('_id')
    .ne(req.user!.id)
    .sort({ publicId: -1 })
    .limit(limit + 1)
    .select('name publicId')
    .lean();
  const portraits = await portraitsFor(rows.map(row => row._id));
  res.json({
    players: rows.slice(0, limit).map(row => ({ ...summary(row), portrait: portraits.get(String(row._id)) })),
    next: rows.length > limit ? rows[limit - 1]!.publicId : null,
  });
});

async function connections(id: Types.ObjectId, viewer: string) {
  const [followers, following, relation] = await Promise.all([
    Follow.countDocuments({ following: id }),
    Follow.countDocuments({ follower: id }),
    Follow.exists({ follower: viewer, following: id }),
  ]);
  return { followers, following, isFollowing: Boolean(relation) };
}

playerRouter.get('/:id', async (req, res) => {
  const player = await findPlayer(req.params.id);
  const id = player._id;
  const [social, items, keys, stats, portraits] = await Promise.all([
    connections(id, req.user!.id),
    catalog(),
    AchievementUnlock.distinct('key', { userId: id }),
    publicStats(id),
    portraitsFor([id]),
  ]);
  const { stats: { xp: combatXp } } = await battleHistory(String(id));
  const earned = new Set(keys);
  const badges = items
    .filter((b) => earned.has(b.key))
    .map(({ key, name, icon, color, title, rarity, frame }) => ({
      key,
      name,
      icon,
      color,
      title,
      rarity,
      frame,
    }));
  const equipped = (key?: string | null) => (badges.some((b) => b.key === key) ? key : null);
  res.json({
    ...summary(player),
    portrait: portraits.get(String(id)),
    ...social,
    stats: combatXp ? { ...stats, combatXp } : stats,
    badges,
    equipment: {
      badge: equipped(player.equipment?.badge),
      title: equipped(player.equipment?.title),
      frame: equipped(player.equipment?.frame),
    },
  });
});

const changeFollow: RequestHandler = async (req, res) => {
  const id = (await findPlayer(req.params.id))._id;
  const viewer = req.user!.id;
  if (id.equals(viewer)) throw new AppError('You cannot follow yourself', 400);
  const edge = { follower: viewer, following: id };
  if (req.method === 'PUT') {
    await Follow.updateOne(edge, { $setOnInsert: edge }, { upsert: true });
  } else {
    await Follow.deleteOne(edge);
  }
  res.json(await connections(id, viewer));
};
playerRouter.put('/:id/follow', changeFollow);
playerRouter.delete('/:id/follow', changeFollow);

playerRouter.get('/:id/:list', async (req, res) => {
  const id = (await findPlayer(req.params.id))._id;
  const list = req.params.list;
  if (list !== 'followers' && list !== 'following') throw new AppError('Unknown list', 404);
  const filter = list === 'followers' ? { following: id } : { follower: id };
  const { rows, next } = page(
    await Follow.find({ ...filter, ...before(req.query.cursor) })
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean(),
  );
  const ids = rows.map((row) => (list === 'followers' ? row.follower : row.following));
  const users = await User.find({ _id: { $in: ids } })
    .select('name publicId')
    .lean();
  const portraits = await portraitsFor(ids);
  const byId = new Map(users.map((u) => [u._id.toString(), { ...summary(u), portrait: portraits.get(String(u._id)) }]));
  res.json({ players: ids.map((key) => byId.get(key.toString())).filter(Boolean), next });
});
