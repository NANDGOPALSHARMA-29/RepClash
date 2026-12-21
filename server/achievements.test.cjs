const { test } = require('node:test');
const assert = require('node:assert/strict');
const { achievementMetrics, defaults } = require('./dist/services/achievements');
const { equipmentSchema, definitionSchema } = require('./dist/models/Achievement');
const start = Date.parse('2026-01-01');
const day = (i, reps = 10) => ({
  _id: new Date(start - i * 86400000).toISOString().slice(0, 10),
  sets: 2,
  reps,
  best: reps / 2,
});
const metrics = (days) => achievementMetrics(days, day(0)._id);
test('streak thresholds include each exact IST boundary', () => {
  const streaks = defaults.filter((item) => item.metric === 'streak');
  assert.deepEqual(
    streaks.map((i) => [i.target, i.name]),
    [
      [3, 'Rookie Warrior'],
      [7, 'Consistency Unlocked'],
      [14, 'Iron Discipline'],
      [30, 'Unbreakable'],
      [100, 'Immortal'],
      [30, 'Iron Will'],
    ],
  );
  for (const item of streaks) {
    const days = Array.from({ length: item.target }, (_, i) => day(i));
    assert.equal(metrics(days).streak, item.target);
    assert.equal(metrics(days.slice(1)).streak, item.target - 1);
  }
});
test('empty days and missing days break runs, future dates earn nothing', () => {
  assert.deepEqual(metrics([day(-1, 100), day(0), day(1, 0), day(2), day(3), day(5)]), {
    streak: 2,
    clears: 4,
    camera: 0,
    wins: 0,
    mornings: 0,
    returns: 2,
    total: 40,
    best: 5,
  });
  assert.equal(metrics([{ ...day(1), sets: 1 }]).clears, 0);
});
test('profile selections only accept three nullable keys, no grants', () => {
  const selection = { badge: null, frame: 'rookie', title: null };
  assert.ok(equipmentSchema.safeParse(selection).success);
  assert.ok(!equipmentSchema.safeParse({ ...selection, owned: ['immortal'] }).success);
  assert.ok(!equipmentSchema.safeParse({ ...selection, badge: 123 }).success);
  assert.ok(!definitionSchema.safeParse({ ...defaults[0], target: -5 }).success);
  assert.equal(new Set(defaults.map((i) => i.key)).size, defaults.length);
});
