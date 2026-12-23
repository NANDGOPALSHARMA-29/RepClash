import { dateKey, dayStart, morningDate } from '../src/lib/indiaTime';
import { formatDayKey, formatSessionDate } from '../src/lib/format';
import { completedFirst } from '../src/lib/achievements';
import { strict as assert } from 'node:assert';
import { buildProgress, ghostReps, levelProgress, sessionRewards } from '../src/lib/playerProgress';
for (const [level, start, next] of [
  [1, 0, 500],
  [2, 500, 800],
  [3, 800, 1200],
  [4, 1200, 1700],
  [5, 1700, 2300],
] as const) {
  const expected = { level, levelStart: start, nextLevelXp: next };
  assert.deepEqual(levelProgress(start), expected);
  assert.deepEqual(levelProgress(next - 1), expected);
}
const now = Date.parse('2026-05-01T12:00:00Z');
const set = (id: string, reps: number, offset = 0, duration = 30) => ({
  clientSessionId: id,
  reps,
  duration,
  completedAt: new Date(now + offset * 86400000).toISOString(),
});
const empty = buildProgress([set('empty', 0)], undefined, now);
assert.equal(empty.xp, 0);
assert.equal(empty.currentStreak, 0);
assert.equal(empty.ghost, null);
const first = set('a', 10);
const veteran = buildProgress([], {
  days: [],
  combat: {
    duration: 30,
    recent: [],
    stats: {
      total: 5, wins: 5, losses: 0, draws: 0, winRate: 100,
      reps: 100, best: 20, streak: 5, xp: 500,
    },
  },
}, now);
assert.equal(veteran.level, 2);
assert.equal(veteran.lifetimeReps, 0);
assert.equal(veteran.lifetimeSessions, 0);
assert.equal(veteran.ghost, null);
assert.equal(sessionRewards(veteran, first).xp, sessionRewards(empty, first).xp);
const catalog = {
  missionPlans: [
    {
      start: '2026-01-01',
      tasks: [
        { key: 'a', name: 'A', goal: 'a', metric: 'reps' as const, target: 1, xp: 10 },
        { key: 'b', name: 'B', goal: 'b', metric: 'reps' as const, target: 10, xp: 25 },
        { key: 'c', name: 'C', goal: 'c', metric: 'sets' as const, target: 2, xp: 40 },
      ],
      cycle: [['a', 'b', 'c']],
    },
  ],
  days: [],
  achievements: {
    items: (
      [
        { name: 'Iron arms', key: 'arms', metric: 'best', target: 20 },
        { name: 'Clean sweep', key: 'clean', metric: 'clears', target: 1 },
      ] as const
    ).map((item) => ({
      ...item,
      goal: 'test',
      rarity: 'Rare',
      title: item.name,
      icon: 'star',
      frame: 'orbit' as const,
      color: '#ffffff',
    })),
    owned: [],
    equipment: { badge: null, title: null, frame: null },
  },
};
const before = buildProgress([first, first], catalog, now);
assert.equal(before.xp, 85);
const second = set('b', 20);
const reward = sessionRewards(before, second);
assert.equal(reward.xp, 140);
assert.deepEqual(
  reward.badges.map((b) => b.name),
  ['Iron arms', 'Clean sweep'],
);
const combined = buildProgress([second], before, now);
const previouslyOwned = buildProgress(
  [first],
  {
    ...catalog,
    achievements: { ...catalog.achievements, owned: reward.badges.map((b) => b.key) },
  },
  now,
);
assert.deepEqual(sessionRewards(previouslyOwned, second).badges, []);
assert.equal(sessionRewards(before, set('tie', first.reps)).record, false);
assert.equal(combined.xp, 225);
assert.equal(before.xp, 85);
assert.deepEqual(combined, buildProgress([first, second], catalog, now));
const week = buildProgress(
  [set('x', 30, -3), set('y', 30, -2, 25), set('z', 100, -1, 0)],
  catalog,
  now,
);
assert.equal(week.currentStreak, 3);
assert.equal(week.longest, 3);
assert.equal(week.best, 100);
assert.equal(week.level, 3);
assert.equal(
  week.missions.some((m) => m.done),
  false,
);
assert.deepEqual(week.ghost, { reps: 30, duration: 25 });
assert.equal(ghostReps(week.ghost!, 10), 12);
assert.equal(ghostReps(week.ghost!, 30), 30);
assert.equal(buildProgress([], week, now + 86400000).currentStreak, 0);
assert.equal(sessionRewards(before, set('c', 90)).level, 2);
assert.equal(sessionRewards(before, set('d', 135)).level, 3);

const sorted = completedFirst([
  before.badges[0]!,
  { ...combined.badges[1]!, owned: true },
  combined.badges[0]!,
]);
assert.deepEqual(
  sorted.map((b) => [b.owned, b.done]),
  [
    [true, true],
    [false, true],
    [false, false],
  ],
);
const timed = {
  ...first,
  cameraCounted: true,
  completedAt: '2026-05-01T04:00:00Z',
  ghostTarget: { reps: 9, duration: 30 },
};
const tracked = buildProgress(
  [timed, { ...timed, clientSessionId: 'again', duration: 20 }],
  undefined,
  now,
);
assert.equal(tracked.days[0]?.wins, 1);
assert.equal(tracked.days[0]?.camera, 2);
assert.deepEqual(tracked.days[0]?.mornings, ['2026-05-01']);

const rotating = {
  ...catalog,
  missionPlans: [
    ...catalog.missionPlans,
    {
      start: '2026-05-02',
      tasks: catalog.missionPlans[0]!.tasks.map((t) => ({ ...t, xp: 5 })),
      cycle: [
        ['b', 'a', 'c'],
        ['a', 'c', 'b'],
      ],
    },
  ],
};
const later = buildProgress([first, set('next', 10, 1)], rotating, now + 86400000);
assert.equal(later.xp, 85 + 60);
assert.equal(later.missions[0]?.key, 'b');
assert.equal(later.missionDay, 1);
assert.equal(sessionRewards(later, set('third', 1, 1)).xp, 10);
assert.equal(buildProgress([], later, now + 86400000 * 2).missionDay, 2);
assert.equal(buildProgress([], later, now + 86400000 * 3).missionDay, 1);

const midnight = Date.parse('2026-05-03T18:30:00Z');
assert.equal(dayStart('2026-05-04'), midnight);
assert.equal(dateKey(midnight - 1), '2026-05-03');
assert.equal(formatDayKey(new Date(midnight).toISOString()), '2026-05-04');
assert.match(formatSessionDate(new Date(midnight).toISOString()), /12:00 am IST/i);
assert.equal(morningDate(midnight + 5 * 3600000 - 1), undefined);
assert.equal(morningDate(midnight + 5 * 3600000), '2026-05-04');
assert.equal(morningDate(midnight + 12 * 3600000 - 1), '2026-05-04');
assert.equal(morningDate(midnight + 12 * 3600000), undefined);
const split = buildProgress(
  [
    { ...first, completedAt: new Date(midnight - 1).toISOString() },
    { ...second, completedAt: new Date(midnight).toISOString() },
  ],
  rotating,
  midnight,
);
assert.equal(split.currentStreak, 2);
assert.equal(split.todayReps, 20);
assert.equal(split.weeklyActivity.at(-1)?.label, 'Mon');
assert.equal(split.missionDay, 1);
console.log('Player progress and IST checks passed');
