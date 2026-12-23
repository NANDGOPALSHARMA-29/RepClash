import { Types } from 'mongoose';
import { AchievementUnlock } from '../models/Achievement';
import { Applause, Comment } from '../models/Activity';
import { Follow } from '../models/Follow';
import { User } from '../models/User';
import { WorkoutSession } from '../models/WorkoutSession';
import { catalog } from './achievements';
import { portraitsFor } from './portraits';
import { AppError } from '../utils/AppError';
import worlds from '../data/journey.json';

type Id = Types.ObjectId;
const size = 12;
export async function names(ids: Id[]) {
  const [users, portraits] = await Promise.all([
    User.find({ _id: { $in: ids } }).select('name publicId').lean(), portraitsFor(ids),
  ]);
  return new Map(users.map(u => [String(u._id), { name: u.name, id: u.publicId, portrait: portraits.get(String(u._id)) }]));
}

// Use the original unlock or workout as the thread identity. Re-check access
// on every interaction, including links opened before an unfollow.
export async function ownerOf(post: string, viewer: string) {
  if (!/^[bw][a-f0-9]{24}$/.test(post)) throw new AppError('Invalid activity', 400);
  const id = post.slice(1);
  const missing = new AppError('Activity unavailable', 404);
  let owner: Id;
  if (post.startsWith('b')) {
    const badge = await AchievementUnlock.findById(id).lean();
    if (!badge || !(await catalog()).some(x => x.key === badge.key)) throw missing;
    owner = badge.userId;
  } else {
    const w = await WorkoutSession.findById(id).lean();
    if (!w || w.reps <= 0) throw missing;
    owner = w.userId;
    if (!w.clearedLevel && await WorkoutSession.exists({
      userId: owner, reps: { $gte: w.reps },
      $or: [{ completedAt: { $lt: w.completedAt } }, { completedAt: w.completedAt, _id: { $lt: w._id } }],
    })) throw missing;
  }
  if (!owner.equals(viewer) && !await Follow.exists({ follower: viewer, following: owner })) throw missing;
  return owner;
}

export async function totals(posts: string[], viewer: string) {
  const filter = { post: { $in: posts } };
  const [groups, comments, mine] = await Promise.all([
    Applause.aggregate<{ _id: { post: string; reaction?: string }; count: number; kudos: number }>([
      { $match: filter },
      { $group: { _id: { post: '$post', reaction: '$reaction' }, count: { $sum: 1 },
        kudos: { $sum: { $cond: ['$kudos', 1, 0] } } } },
    ]),
    Comment.aggregate<{ _id: string; count: number }>([
      { $match: filter }, { $group: { _id: '$post', count: { $sum: 1 } } },
    ]),
    Applause.find({ ...filter, userId: viewer }).lean(),
  ]);
  return posts.map(post => {
    const me = mine.find(x => x.post === post);
    const counts: Record<string, number> = {};
    let kudos = 0;
    for (const g of groups) if (g._id.post === post) {
      if (g._id.reaction) counts[g._id.reaction] = g.count;
      kudos += g.kudos;
    }
    return { counts, kudos, mine: me?.reaction ?? null, gaveKudos: !!me?.kudos,
      comments: comments.find(x => x._id === post)?.count ?? 0 };
  });
}

type SetRow = { _id: Id; userId: Id; completedAt: Date; reps: number; previous: number | null; clearedLevel?: number };

export async function feed(viewer: string, cursor: unknown) {
  if (cursor !== undefined && (typeof cursor !== 'string' || !/^\d{1,13}-[bw][a-f0-9]{24}$/.test(cursor)))
    throw new AppError('Invalid cursor', 400);
  const [time, key] = String(cursor).split('-');
  const date = new Date(Number(time));
  function before(field: string, prefix: string) {
    if (!key) return {};
    const tie = prefix === key[0] ? { _id: { $lt: new Types.ObjectId(key.slice(1)) } } : {};
    return { $or: [{ [field]: { $lt: date } }, ...(prefix > key[0]! ? [] : [{ [field]: date, ...tie }])] };
  }
  const ids = await Follow.distinct('following', { follower: viewer });
  ids.push(new Types.ObjectId(viewer));
  const userId = { $in: ids };
  const badges = new Map((await catalog()).map(item => [item.key, item]));
  const [unlocks, sets] = await Promise.all([
    AchievementUnlock.find({ userId, key: { $in: [...badges.keys()] }, ...before('unlockedAt', 'b') })
      .sort({ unlockedAt: -1, _id: -1 }).limit(size + 1).lean(),
    // Only earlier sets contribute to the record, so pagination can skip newer sets.
    WorkoutSession.aggregate<SetRow>([
      { $match: { userId, reps: { $gt: 0 }, ...before('completedAt', 'w') } },
      { $project: { userId: 1, completedAt: 1, reps: 1, clearedLevel: 1 } },
      { $setWindowFields: { partitionBy: '$userId', sortBy: { completedAt: 1, _id: 1 },
        output: { previous: { $max: '$reps', window: { documents: ['unbounded', -1] } } } } },
      { $match: { $or: [{ clearedLevel: { $gt: 0 } }, { $expr: { $gt: ['$reps', '$previous'] } }] } },
      { $sort: { completedAt: -1, _id: -1 } }, { $limit: size + 1 },
    ]).allowDiskUse(true),
  ]);
  const events = [
    ...unlocks.map(u => {
      const badge = badges.get(u.key)!;
      return { id: 'b' + u._id, actor: u.userId, at: u.unlockedAt, kind: 'badge',
        title: 'Unlocked ' + badge.name, detail: badge.goal };
    }),
    ...sets.map(w => {
      const base = { id: 'w' + w._id, actor: w.userId, at: w.completedAt };
      const level = w.clearedLevel;
      if (level) {
        const world = worlds[Math.floor((level - 1) / 5)]!;
        const boss = level % 5 === 0;
        const next = level === 50 ? 'Campaign complete' : 'Reached Level ' + (level + 1);
        return { ...base, kind: boss ? 'boss' : 'level',
          title: boss ? 'Defeated ' + world.levels[4]!.title : next,
          detail: world.title + ' · ' + (boss ? next : 'Cleared Level ' + level) };
      }
      return { ...base, kind: 'best', title: w.previous ? 'Beat their personal best' : 'Set a first personal best',
        detail: w.reps + ' push-ups' + (w.previous ? ' · +' + (w.reps - w.previous) + ' reps' : '') };
    }),
  ].sort((a,b) => +b.at - +a.at || b.id.localeCompare(a.id));
  const page = events.slice(0, size);
  const last = page.at(-1);
  const [players, stats] = await Promise.all([names(page.map(p => p.actor)), totals(page.map(p => p.id), viewer)]);
  return {
    items: page.flatMap(({ actor, ...item }, i) => {
      const player = players.get(String(actor));
      return player ? [{ ...item, player, stats: stats[i] }] : [];
    }),
    next: last && events.length > size ? +last.at + '-' + last.id : null,
  };
}
