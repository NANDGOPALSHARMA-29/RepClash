const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongo = require('mongoose');
const { weekStart, placement, WEEK } = require('./dist/services/leagueRules');
const { leagueBoard, rollSeasons } = require('./dist/services/leagues');
const { LeagueResult } = require('./dist/models/League');
const { initializeAchievements, equip } = require('./dist/services/achievements');
const { AchievementUnlock } = require('./dist/models/Achievement');
const { WorkoutSession } = require('./dist/models/WorkoutSession');
const { User } = require('./dist/models/User');
test('IST Monday and safe movement boundaries', () => {
  assert.equal(weekStart(new Date('2027-01-03T23:59Z')).toISOString(), '2027-01-03T18:30:00.000Z');
  assert.equal(
    weekStart(new Date('2027-01-03T18:29:59.999Z')).toISOString(),
    '2026-12-27T18:30:00.000Z',
  );
  assert.equal(
    weekStart(new Date('2027-01-03T18:30:00Z')).toISOString(),
    '2027-01-03T18:30:00.000Z',
  );
  const row = { tier: 2, days: 3, rank: 1, players: 10 };
  assert.equal(placement(row), 3);
  assert.equal(placement({ ...row, days: 2 }), 2);
  assert.equal(placement({ ...row, rank: 10 }), 1);
  assert.equal(placement({ ...row, rank: 9 }), 2);
  assert.equal(placement({ ...row, tier: 0, rank: 10 }), 0);
  assert.equal(placement({ ...row, tier: 5 }), 5);
  assert.equal(placement({ ...row, players: 4, rank: 4 }), 2);
  assert.equal(placement({ ...row, players: 1 }), 2);
});
test(
  'weekly rankings, point caps, results and permanent rewards',
  { skip: !process.env.REP_CLASH_MONGO_TEST },
  async () => {
    const { MongoMemoryServer } = require('mongodb-memory-server-core');
    const db = await MongoMemoryServer.create();
    try {
      await mongo.connect(db.getUri());
      await initializeAchievements();
      await LeagueResult.createIndexes();
      const start = Date.parse('2026-05-04T00:00:00+05:30');
      await rollSeasons(new Date(start));
      const ids = Array.from({ length: 55 }, () => new mongo.Types.ObjectId());
      await User.insertMany(
        ids.map((_id, i) => ({
          _id,
          name: 'Player ' + i,
          email: i + '@example.org',
          passwordHash: 'fixture',
        })),
      );
      let serial = 0;
      function session(i, day, reps, extra = {}) {
        const completedAt = new Date(start + day * 86400000 + 600000 + ++serial * 200000);
        return {
          userId: ids[i],
          clientSessionId: 'work' + serial,
          cameraCounted: true,
          reps,
          duration: 120,
          startedAt: new Date(+completedAt - 120000),
          completedAt,
          createdAt: completedAt,
          ...extra,
        };
      }
      await WorkoutSession.insertMany([
        ...ids.map((_, i) => session(i, 0, i === 54 ? 1 : 10)),
        session(0, 1, 10),
        session(0, 2, 10),
        session(0, 2, 11, { leagueWin: true }),
        session(0, 2, 12, { leagueWin: true }),
        session(1, 1, 200),
        session(2, 1, 200),
        session(54, 1, 200, { cameraCounted: false }),
        session(54, 2, 200, { duration: 1 }),
        session(54, 3, 10, { createdAt: new Date(start + WEEK + 1) }),
      ]);
      const board = await leagueBoard(ids[54], undefined, new Date(start + WEEK - 1));
      assert.equal(board.players, 55);
      assert.equal(board.leaders.length, 51);
      assert.deepEqual(
        board.leaders.slice(0, 4).map((x) => x.rank),
        [1, 2, 2, 4],
      );
      assert.equal(board.leaders[0].points, 75);
      assert.equal(board.leaders[0].wins, 1);
      assert.equal(board.leaders[0].name, 'Player 0');
      assert.equal(board.leaders[0].id, (await User.findById(ids[0])).publicId);
      assert.ok(board.leaders.every((row) => row.id));
      assert.equal(board.leaders.at(-1).rank, 55);
      assert.equal(board.leaders.at(-1).points, 15);
      assert.ok(!JSON.stringify(board).includes('@example.org'));
      assert.ok(!JSON.stringify(board).includes(String(ids[0])));
      const next = new Date(start + WEEK);
      const promoted = await leagueBoard(ids[0], undefined, next);
      assert.equal(promoted.myTier, 1);
      assert.equal(promoted.previous.rank, 1);
      assert.equal(promoted.players, 0);
      await rollSeasons(next);
      assert.equal(await LeagueResult.countDocuments(), 55);
      assert.equal(await AchievementUnlock.countDocuments({ key: 'league-bronze' }), 55);
      await equip(ids[0], { badge: 'league-bronze', frame: null, title: null });
      await assert.rejects(equip(ids[0], { badge: 'league-silver', frame: null, title: null }));
      await WorkoutSession.insertMany([session(0, 7, 1), session(1, 7, 1)]);
      const silver = await leagueBoard(ids[0], undefined, new Date(start + WEEK + 86400000));
      assert.equal(silver.players, 1);
      assert.equal(silver.leaders[0].self, true);
      assert.equal((await leagueBoard(ids[0], 0, new Date(start + WEEK + 86400000))).players, 1);
      // Four additional Silver finishers give the lowest player a demotion zone.
      const silverIds = ids.slice(2, 6);
      await LeagueResult.updateMany(
        { userId: { $in: silverIds }, start: new Date(start) },
        { $set: { nextTier: 1 } },
      );
      await WorkoutSession.insertMany(silverIds.map((_, i) => session(i + 2, 7, 10)));
      const low = await leagueBoard(ids[0], undefined, new Date(start + WEEK + 86400000));
      assert.equal(low.leaders.at(-1).movement, -1);
      await rollSeasons(new Date(start + WEEK * 3));
      const returning = await leagueBoard(ids[0], undefined, new Date(start + WEEK * 3));
      assert.equal(returning.myTier, 0);
      assert.equal(returning.previous.tier, 1);
      assert.equal(returning.previous.rank, 5);

      assert.equal(await LeagueResult.countDocuments(), 61);
      assert.equal(await AchievementUnlock.countDocuments({ key: 'league-silver' }), 5);
    } finally {
      await mongo.disconnect();
      await db.stop();
    }
  },
);
