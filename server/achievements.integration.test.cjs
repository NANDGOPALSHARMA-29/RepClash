const { dateKey, dayStart } = require('./dist/utils/indiaTime');
const { test } = require('node:test');
const mongo = require('mongoose'),
  assert = require('node:assert/strict');
const { initializeAchievements, getAchievements, equip } = require('./dist/services/achievements');
const { Achievement, AchievementUnlock } = require('./dist/models/Achievement');
const { User } = require('./dist/models/User');
const { WorkoutSession } = require('./dist/models/WorkoutSession');
const { createWorkout, getWorkoutStats } = require('./dist/controllers/workoutController');
test(
  'MongoDB backfill, grant concurrency and equipment ownership',
  { skip: !process.env.REP_CLASH_MONGO_TEST },
  async () => {
    const { MongoMemoryServer } = require('mongodb-memory-server-core');
    const db = await MongoMemoryServer.create();
    try {
      await mongo.connect(db.getUri());
      await initializeAchievements();
      await Achievement.updateOne({ key: 'rookie' }, { $set: { title: 'Custom Rookie' } });
      await initializeAchievements();
      assert.equal(await Achievement.countDocuments(), 25);
      const user = await User.create({
        name: 'Test',
        email: 'test@example.com',
        passwordHash: 'fixture',
      });
      const userId = user._id;
      const wear = { badge: 'rookie', title: 'immortal', frame: 'discipline' };
      await assert.rejects(equip(userId, wear));
      const afternoon = dayStart(dateKey(Date.now())) + 14 * 3600000;
      await WorkoutSession.insertMany(
        Array.from({ length: 100 }, (_, i) => ({
          userId,
          clientSessionId: 'test' + i,
          reps: 10,
          duration: 10,
          startedAt: new Date(afternoon - i * 86400000 - 10000),
          completedAt: new Date(afternoon - i * 86400000),
        })),
      );
      async function load() {
        let result;
        await getWorkoutStats(
          { user: { id: String(userId) } },
          { status: () => ({ json: (data) => (result = data) }) },
        );
        return result;
      }
      const result = await Promise.all([load(), load(), load()]);
      assert.equal(result[0].currentStreak, 100);
      assert.equal(
        result[0].achievements.items.find((d) => d.key === 'rookie').title,
        'Custom Rookie',
      );
      assert.ok(result.every((r) => r.achievements.owned.length === 11));
      assert.equal(result[0].lifetimeReps, 1000);
      assert.equal(await AchievementUnlock.countDocuments(), 11);
      await equip(userId, wear);
      const saved = await getAchievements(userId, [], '2026-01-01');
      assert.deepEqual(saved.equipment, wear);
      assert.ok(saved.owned.includes('immortal'));
      await assert.rejects(equip(new mongo.Types.ObjectId(), wear));
      const base = Date.parse(new Date(Date.now() - 200 * 86400000).toISOString().slice(0, 10));
      async function record(id, day, hour, reps, target, duration = 10) {
        const time = base + day * 86400000 + hour * 3600000;
        const body = {
          clientSessionId: id,
          cameraCounted: true,
          offsetMinutes: -480,
          reps,
          duration,
          startedAt: new Date(time - duration * 1000).toISOString(),
          completedAt: new Date(time).toISOString(),
          ghostTarget: target ? { reps: target, duration: 10 } : undefined,
        };
        let workout;
        await createWorkout(
          { user: { id: String(userId) }, body },
          {
            status: () => ({
              json: (result) => {
                workout = result.workout;
              },
            }),
          },
        );
        return workout;
      }
      await record('base', 0, 0, 90);
      assert.equal((await record('noon', 0, 6.5, 1)).morningDate, undefined);
      assert.equal((await record('tie1', 0, 7, 90, 90)).ghostWin, false);
      assert.equal((await record('early', 0, 8, 91, 90, 8)).ghostWin, false);
      assert.equal((await record('unknown', 0, 9, 95, 94)).ghostWin, false);
      for (let i = 1; i <= 9; i++)
        assert.equal((await record('race' + i, i, i < 6 ? 1 : 9, 90 + i, 89 + i)).ghostWin, true);
      const almost = (await load()).achievements.owned;
      assert.ok(almost.includes('first-blood') && almost.includes('comeback-king'));
      for (const key of ['early-bird', 'machine', 'rival-slayer']) assert.ok(!almost.includes(key));
      await record('race10', 10, 1, 100, 99);
      assert.equal((await WorkoutSession.findOne({ clientSessionId: 'race10' })).leagueWin, true);
      await record('replay', 11, 1, 100, 99);
      assert.equal((await WorkoutSession.findOne({ clientSessionId: 'replay' })).leagueWin, false);
      const unlocked = (await load()).achievements.owned;
      for (const key of ['early-bird', 'machine', 'rival-slayer'])
        assert.ok(unlocked.includes(key));
      const reset = { badge: null, title: null, frame: null };
      await equip(userId, reset);
      assert.deepEqual((await load()).achievements.equipment, reset);
    } finally {
      await mongo.disconnect();
      await db.stop();
    }
  },
);
