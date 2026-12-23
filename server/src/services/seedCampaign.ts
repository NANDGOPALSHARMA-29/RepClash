import worlds from '../data/journey.json';
import { CampaignChapter, CampaignLevel, CampaignChallenge, Journey } from '../models/Campaign';

export async function seedCampaign() {
  const chapters = [];
  const levels = [];
  const challenges = [];
  if (worlds.length !== 10) throw Error('Expected ten worlds');
  for (const [w, world] of worlds.entries()) {
    const { levels: group, ...meta } = world;
    if (group.length !== 5) throw Error('Incomplete world ' + world.title);
    const boss = group[4]!.title;
    chapters.push({ ...meta, _id: w + 1, boss, reward: boss + ' portrait', xp: 100 });
    for (const [l, level] of group.entries()) {
      const number = w * 5 + l + 1;
      const { challenges: tasks, ...detail } = level;
      if (tasks.length !== 5) throw Error('Incomplete level ' + number);
      levels.push({ ...detail, _id: number, chapter: w + 1, x: [48, 25, 46, 74, 53][l], boss: l === 4, xp: 25 });
      for (const [i, task] of tasks.entries()) {
        challenges.push({ ...task, _id: w * 25 + l * 5 + i + 1, level: number,
          tier: ['easy','medium','hard','very hard','boss'][i], boss: i === 4,
          percent: 50 + i * 10 + w, xp: i === 4 ? 20 : 10 });
      }
    }
  }
  await Promise.all([CampaignChapter.createIndexes(), CampaignLevel.createIndexes(),
    CampaignChallenge.createIndexes(), Journey.createIndexes()]);
  const upserts = <T extends { _id: number }>(items: T[]) => items.map(({ _id, ...fields }) => ({
    updateOne: { filter: { _id }, update: { $set: fields }, upsert: true },
  }));
  await CampaignChapter.bulkWrite(upserts(chapters));
  await CampaignLevel.bulkWrite(upserts(levels));
  await CampaignChallenge.bulkWrite(upserts(challenges));
  // Existing players may have unlocked portraits before automatic claiming.
  // Zero means the player explicitly chose their initial. Reward 11 is a title.
  const portraits = { $setIntersection: ['$unlocked', chapters.map(c => c._id)] };
  await Journey.collection.updateMany(
    { 'unlocked.0': { $exists: true }, $or: [
      { portrait: null },
      { $expr: { $not: [{ $setIsSubset: [portraits, { $ifNull: ['$claimed', []] }] }] } },
    ] },
    [{ $set: {
      portrait: { $ifNull: ['$portrait', { $max: portraits }] },
      claimed: { $setUnion: [{ $ifNull: ['$claimed', []] }, portraits] },
    } }],
  );
  return { chapters: chapters.length, levels: levels.length, challenges: challenges.length };
}

if (require.main === module) {
  void (async () => {
    const { connectDB, disconnectDB } = await import('../config/db');
    await connectDB();
    try { console.log(await seedCampaign()); } finally { await disconnectDB(); }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
