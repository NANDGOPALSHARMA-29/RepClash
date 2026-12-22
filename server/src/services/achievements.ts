import { dailyMissions, legacyPlan, type MissionPlan } from './missions';
import { tiers } from './leagueRules';
import type { Types } from 'mongoose';
import {
  Achievement,
  AchievementUnlock,
  definitionSchema,
  type Definition,
  type Equipment,
} from '../models/Achievement';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';

export const defaults: Definition[] = [
  {
    key: 'rookie',
    metric: 'streak',
    target: 3,
    name: 'Rookie Warrior',
    rarity: 'Bronze',
    icon: 'swords',
    color: '#FBB57B',
    frame: 'orbit',
    order: 10,
  },
  {
    key: 'consistency',
    metric: 'streak',
    target: 7,
    name: 'Consistency Unlocked',
    rarity: 'Rare',
    icon: 'flame',
    color: '#65DAFF',
    frame: 'prism',
    order: 20,
  },
  {
    key: 'discipline',
    metric: 'streak',
    target: 14,
    name: 'Iron Discipline',
    rarity: 'Epic',
    icon: 'shield',
    color: '#B89BFF',
    frame: 'prism',
    order: 30,
  },
  {
    key: 'unbreakable',
    metric: 'streak',
    target: 30,
    name: 'Unbreakable',
    rarity: 'Legendary',
    icon: 'gem',
    color: '#FFD15B',
    frame: 'crown',
    order: 40,
  },
  {
    key: 'immortal',
    metric: 'streak',
    target: 100,
    name: 'Immortal',
    rarity: 'Mythic',
    icon: 'crown',
    color: '#FF7097',
    frame: 'crown',
    order: 50,
  },
  {
    key: 'lift-off',
    metric: 'total',
    target: 1,
    name: 'Lift off',
    rarity: 'Common',
    icon: 'rocket',
    color: '#C6FF3D',
    frame: 'orbit',
    order: 60,
  },
  {
    key: 'iron-arms',
    metric: 'best',
    target: 20,
    name: 'Iron arms',
    rarity: 'Rare',
    icon: 'dumbbell',
    color: '#76BBFF',
    frame: 'orbit',
    order: 70,
  },
  {
    key: 'century',
    metric: 'total',
    target: 100,
    name: 'Century',
    rarity: 'Rare',
    icon: 'trophy',
    color: '#53E7C1',
    frame: 'prism',
    order: 80,
  },
  {
    key: 'clean-sweep',
    metric: 'clears',
    target: 1,
    name: 'Clean sweep',
    rarity: 'Epic',
    icon: 'target',
    color: '#DE98FF',
    frame: 'prism',
    order: 90,
  },
  {
    key: 'powerhouse',
    metric: 'best',
    target: 50,
    name: 'Powerhouse',
    rarity: 'Epic',
    icon: 'zap',
    color: '#FF9966',
    frame: 'prism',
    order: 100,
  },
  {
    key: 'legend',
    metric: 'total',
    target: 1000,
    name: 'Legend',
    rarity: 'Legendary',
    icon: 'star',
    color: '#FFE18F',
    frame: 'crown',
    order: 110,
  },

  {
    key: 'first-blood',
    metric: 'camera',
    target: 1,
    name: 'First Blood',
    rarity: 'Bronze',
    icon: 'drop',
    color: '#FF7780',
    frame: 'orbit',
    order: 120,
  },
  {
    key: 'century-club',
    metric: 'total',
    target: 100,
    name: 'Century Club',
    rarity: 'Rare',
    icon: 'award',
    color: '#69DDFF',
    frame: 'prism',
    order: 130,
  },
  {
    key: 'thousand-club',
    metric: 'total',
    target: 1000,
    name: 'Thousand Club',
    rarity: 'Legendary',
    icon: 'mountain',
    color: '#FFCC74',
    frame: 'crown',
    order: 140,
  },
  {
    key: 'machine',
    metric: 'best',
    target: 100,
    name: 'Machine',
    rarity: 'Mythic',
    icon: 'cog',
    color: '#FF89DD',
    frame: 'crown',
    order: 150,
  },
  {
    key: 'early-bird',
    metric: 'mornings',
    target: 7,
    name: 'Early Bird',
    rarity: 'Rare',
    icon: 'sunrise',
    color: '#FFA660',
    frame: 'orbit',
    order: 160,
  },
  {
    key: 'comeback-king',
    metric: 'returns',
    target: 1,
    name: 'Comeback King',
    rarity: 'Epic',
    icon: 'comeback',
    color: '#89FFCE',
    frame: 'crown',
    order: 170,
  },
  {
    key: 'rival-slayer',
    metric: 'wins',
    target: 10,
    name: 'Rival Slayer',
    rarity: 'Mythic',
    icon: 'axe',
    color: '#FF5873',
    frame: 'prism',
    order: 180,
  },
  {
    key: 'iron-will',
    metric: 'streak',
    target: 30,
    name: 'Iron Will',
    rarity: 'Legendary',
    icon: 'castle',
    color: '#AFBFFF',
    frame: 'crown',
    order: 190,
  },
].map((item) =>
  definitionSchema.parse({
    ...item,
    title: item.name,
    goal: (
      {
        streak: 'Consecutive days',
        total: 'Lifetime reps',
        best: 'Reps in one session',
        clears: 'Days with all missions done',
        camera: 'Camera-counted sessions with reps',
        mornings: 'Morning missions completed',
        returns: 'Returns after a full day off',
        wins: 'Ghost battles won',
      } as Record<string, string>
    )[item.metric],
  }),
);

export const seasonRewards = tiers.map((t) =>
  definitionSchema.parse({
    key: t.reward,
    metric: 'league',
    target: t.index + 1,
    name: t.name + ' Finisher',
    goal: 'Finish a season in ' + t.name,
    title: t.name + ' Contender',
    frame: t.index >= 4 ? 'crown' : t.index >= 2 ? 'prism' : 'orbit',
    icon: 'shield',
    rarity: t.name,
    color: t.color,
    order: 200 + t.index,
  }),
);
export async function initializeAchievements() {
  await Promise.all([Achievement.createIndexes(), AchievementUnlock.createIndexes()]);
  await Achievement.bulkWrite(
    [...defaults, ...seasonRewards].map((d) => ({
      updateOne: {
        filter: { key: d.key },
        update: { $setOnInsert: { ...d, active: true } },
        upsert: true,
      },
    })),
  );
}
let cache: { items: Definition[]; expires: number } | undefined;
export async function catalog() {
  if (cache && cache.expires > Date.now()) return cache.items;
  const rows = await Achievement.find({ active: true }).sort({ order: 1, key: 1 }).lean();
  const items: Definition[] = [];
  for (const row of rows) {
    const parsed = definitionSchema.safeParse(row);
    if (parsed.success) items.push(parsed.data);
    else console.warn('Invalid achievement definition', row.key);
  }
  cache = { items, expires: Date.now() + 60000 };
  return items;
}
type Daily = {
  camera?: number;
  wins?: number;
  mornings?: (string | null)[];
  _id: string;
  reps: number;
  sets: number;
  best: number;
};
export function achievementMetrics(
  days: Daily[],
  today: string,
  plans: MissionPlan[] = [legacyPlan],
) {
  // The stats aggregation returns one row per IST day, newest first.
  const mornings = new Set<string>();
  const values = {
    camera: 0,
    wins: 0,
    returns: 0,
    mornings: 0,
    total: 0,
    best: 0,
    clears: 0,
    streak: 0,
  };
  let previous = Infinity,
    run = 0;
  for (const d of days) {
    if (!d.reps || d._id > today) continue;
    values.camera += d.camera ?? 0;
    values.wins += d.wins ?? 0;
    for (const date of d.mornings ?? []) if (date) mornings.add(date);
    values.total += d.reps;
    values.best = Math.max(values.best, d.best);
    if (dailyMissions(plans, d._id).every((task) => d[task.metric] >= task.target)) values.clears++;
    const time = Date.parse(d._id);
    if (Number.isFinite(previous) && previous - time > 86400000) values.returns++;
    run = previous - time === 86400000 ? run + 1 : 1;
    previous = time;
    values.streak = Math.max(values.streak, run);
  }
  values.mornings = mornings.size;
  return values;
}
export async function getAchievements(
  userId: Types.ObjectId,
  days: Daily[],
  today: string,
  plans: MissionPlan[] = [legacyPlan],
) {
  const [items, owned, user] = await Promise.all([
    catalog(),
    AchievementUnlock.find({ userId }).select('key -_id').lean(),
    User.findById(userId).select('equipment').lean(),
  ]);
  const values = achievementMetrics(days, today, plans);
  const keys = new Set(owned.map((row) => row.key));
  const grants = items.filter(
    (d) => d.metric !== 'league' && !keys.has(d.key) && values[d.metric] >= d.target,
  );
  if (grants.length) {
    await AchievementUnlock.bulkWrite(
      grants.map(({ key }) => ({
        updateOne: {
          filter: { userId, key },
          update: { $setOnInsert: { unlockedAt: new Date() } },
          upsert: true,
        },
      })),
      { ordered: false },
    );
    for (const d of grants) keys.add(d.key);
  }
  const available = new Set(items.filter((d) => keys.has(d.key)).map((d) => d.key));
  const active = (key?: string | null) => (key && available.has(key) ? key : null);
  return {
    items,
    owned: [...available],
    equipment: {
      badge: active(user?.equipment?.badge),
      title: active(user?.equipment?.title),
      frame: active(user?.equipment?.frame),
    },
  };
}
export async function equip(userId: Types.ObjectId, equipment: Equipment) {
  const keys = [...new Set(Object.values(equipment).filter((k) => k !== null))];
  if (keys.length) {
    const items = await catalog();
    const count = await AchievementUnlock.countDocuments({ userId, key: { $in: keys } });
    if (count !== keys.length || keys.some((key) => !items.some((d) => d.key === key)))
      throw new AppError('Unlock this reward before equipping it.', 403);
  }
  const result = await User.updateOne(
    { _id: userId },
    { $set: { equipment } },
    { runValidators: true },
  );
  if (!result.matchedCount) throw new AppError('Account not found', 404);
  return equipment;
}
