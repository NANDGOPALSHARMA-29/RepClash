const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  legacyPlan,
  rotation,
  planSchema,
  dailyMissions,
  initializeMissions,
  missionPlans,
  MissionSchedule,
} = require('./dist/services/missions');
const { achievementMetrics } = require('./dist/services/achievements');
const start = '2026-05-04';
const plans = [legacyPlan, rotation(start)];
const date = (i) => new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10);
test('30 different daily triples, old dates protected, automatic repeat', () => {
  const unique = new Set();
  for (let i = 0; i < 30; i++) {
    const daily = dailyMissions(plans, date(i));
    assert.equal(daily.length, 3);
    assert.equal(
      daily.reduce((sum, t) => sum + t.xp, 0),
      75,
    );
    unique.add(daily.map((t) => t.key).join(','));
    assert.deepEqual(daily, dailyMissions(plans, date(i + 30)));
  }
  assert.equal(unique.size, 30);
  assert.deepEqual(dailyMissions(plans, date(-1)), dailyMissions(plans, date(0)));
  assert.ok(!planSchema.safeParse({ ...plans[1], cycle: [['first', 'first', 'unknown']] }).success);
});
test(
  'schedule drives clean sweep, week points, and survives restart',
  { skip: !process.env.REP_CLASH_MONGO_TEST },
  async () => {
    const { MongoMemoryServer } = require('mongodb-memory-server-core');
    const mongo = require('mongoose');
    const { User } = require('./dist/models/User');
    const { WorkoutSession } = require('./dist/models/WorkoutSession');
    const { leagueBoard } = require('./dist/services/leagues');
    const { getWorkoutStats } = require('./dist/controllers/workoutController');
    const db = await MongoMemoryServer.create();
    try {
      await mongo.connect(db.getUri());
      await initializeMissions(new Date('2026-05-03T18:30:00Z'));
      await initializeMissions(new Date(date(4)));
      assert.deepEqual(await missionPlans(), plans);
      const user = await User.create({
        name: 'Test',
        email: 'test@example.org',
        passwordHash: 'fixture',
      });
      const completedAt = new Date(date(1) + 'T10:00:00Z');
      await WorkoutSession.create({
        userId: user._id,
        clientSessionId: 'workout',
        reps: 12,
        duration: 30,
        cameraCounted: true,
        completedAt,
        startedAt: new Date(+completedAt - 30000),
        createdAt: completedAt,
      });
      const board = await leagueBoard(user._id, 0, new Date(date(2)));
      assert.equal(board.leaders[0].missions, 3);
      assert.equal(board.leaders[0].points, 25);
      let stats;
      await getWorkoutStats(
        { user: { id: String(user._id) } },
        { status: () => ({ json: (data) => (stats = data) }) },
      );
      assert.deepEqual(stats.missionPlans, plans);
      assert.equal(achievementMetrics(stats.days, date(2), stats.missionPlans).clears, 1);
      assert.equal(achievementMetrics(stats.days, date(2), [legacyPlan]).clears, 0);
      const edge = new Date('2026-05-05T18:30:00Z');
      await WorkoutSession.create({
        userId: user._id,
        clientSessionId: 'edge',
        reps: 3,
        duration: 10,
        cameraCounted: true,
        completedAt: edge,
        startedAt: new Date(+edge - 10000),
        createdAt: edge,
      });
      const revised = await leagueBoard(user._id, 0, new Date(+edge + 1));
      assert.equal(revised.leaders[0].days, 2);
      assert.equal(revised.leaders[0].missions, 4);
      await getWorkoutStats(
        { user: { id: String(user._id) } },
        { status: () => ({ json: (data) => (stats = data) }) },
      );
      assert.equal(stats.days[0]._id, '2026-05-06');
      await MissionSchedule.create({ ...rotation(date(4)), _id: 'v2' });
      const updated = await missionPlans();
      assert.deepEqual(dailyMissions(updated, date(1)), dailyMissions(plans, date(1)));
      assert.deepEqual(dailyMissions(updated, date(4)), dailyMissions(plans, start));
    } finally {
      await mongo.disconnect();
      await db.stop();
    }
  },
);
