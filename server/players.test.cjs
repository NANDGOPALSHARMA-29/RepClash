const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongo = require('mongoose');

test(
  'player privacy, search, and follow relationships',
  { skip: !process.env.REP_CLASH_MONGO_TEST },
  async () => {
    const { MongoMemoryServer } = require('mongodb-memory-server-core');
    const db = await MongoMemoryServer.create();
    let server;
    try {
      process.env.MONGODB_URI = db.getUri();
      process.env.JWT_SECRET = 'test-only-social-secret';
      await mongo.connect(process.env.MONGODB_URI);
      const { createApp } = require('./dist/app');
      const { AUTH_COOKIE_NAME, signAuthToken } = require('./dist/utils/jwt');
      const { User, initializeProfiles } = require('./dist/models/User');
      const { Follow } = require('./dist/models/Follow');
      const { AchievementUnlock } = require('./dist/models/Achievement');
      const { initializeAchievements } = require('./dist/services/achievements');
      await initializeAchievements();
      await Follow.createIndexes();
      const legacy = await User.collection.insertOne({
        name: 'Legacy',
        email: 'legacy@example.org',
      });
      await initializeProfiles();
      const migrated = await User.findById(legacy.insertedId).lean();
      assert.ok(migrated.publicId && migrated.publicId !== legacy.insertedId.toString());
      assert.equal(migrated.searchName, 'legacy');
      const [a, b, ...others] = await User.insertMany(
        Array.from({ length: 28 }, (_, i) => ({
          name: 'Runner ' + i,
          email: 'player' + i + '@example.org',
          passwordHash: 'test-only',
          equipment: { badge: 'rookie', frame: 'rookie', title: 'unearned' },
        })),
      );
      await AchievementUnlock.create({ userId: b._id, key: 'rookie' });
      const { WorkoutSession } = require('./dist/models/WorkoutSession');
      const { DAY, dayStart, dateKey } = require('./dist/utils/indiaTime');
      const midnight = dayStart(dateKey(Date.now()));
      await WorkoutSession.insertMany(
        [12, 8, 5, 40].map((reps, i) => {
          const completedAt = new Date(midnight - [1, 5000, DAY + 1, 7 * DAY][i]);
          return {
            userId: b._id,
            clientSessionId: 'set-' + i,
            reps,
            duration: 60,
            startedAt: new Date(+completedAt - 60000),
            completedAt,
          };
        }),
      );
      server = createApp().listen(0, '127.0.0.1');
      await require('node:events').once(server, 'listening');
      const root = 'http://127.0.0.1:' + server.address().port + '/api/players/';
      async function call(url, method = 'GET', viewer = a, status = 200) {
        const res = await fetch(root + url, {
          method,
          headers: viewer ? { cookie: AUTH_COOKIE_NAME + '=' + signAuthToken(viewer.id) } : {},
        });
        const data = await res.json();
        assert.equal(res.status, status, JSON.stringify(data));
        return data;
      }
      await call(b.publicId, 'GET', null, 401);
      await call('invalid', 'GET', a, 400);
      await call(new mongo.Types.ObjectId().toString(), 'GET', a, 404);
      await call(a.publicId + '/follow', 'PUT', a, 400);
      const profile = await call(b.publicId);
      assert.deepEqual(Object.keys(profile).sort(), [
        'badges',
        'equipment',
        'followers',
        'following',
        'id',
        'isFollowing',
        'name',
        'stats',
      ]);
      assert.deepEqual(profile.stats, {
        lifetimeReps: 65,
        lifetimeSessions: 4,
        best: 40,
        weeklyReps: 25,
        currentStreak: 2,
        missionXp: 120,
      });
      assert.ok(Object.values((await call(a.publicId)).stats).every((value) => value === 0));
      assert.deepEqual(
        profile.badges.map((item) => item.key),
        ['rookie'],
      );
      assert.deepEqual(profile.equipment, { badge: 'rookie', frame: 'rookie', title: null });
      assert.deepEqual((await call(a.publicId)).badges, []);
      const first = await call('?q=run');
      const last = await call('?q=run&cursor=' + first.next);
      assert.equal(new Set([...first.players, ...last.players].map((p) => p.id)).size, 27);
      assert.equal(last.next, null);
      assert.deepEqual((await call('?q=.*')).players, []);
      await Promise.all([call(b.publicId + '/follow', 'PUT'), call(b.publicId + '/follow', 'PUT')]);
      assert.equal((await call(b.publicId)).followers, 1);
      assert.equal((await call(b.publicId)).isFollowing, true);
      assert.equal((await call(a.publicId)).following, 1);
      assert.deepEqual((await call(b.publicId + '/followers', 'GET', b)).players, [
        { name: a.name, id: a.publicId },
      ]);
      assert.deepEqual((await call(a.publicId + '/following')).players, [
        { name: b.name, id: b.publicId },
      ]);
      await call(b.publicId + '/follow', 'DELETE');
      assert.equal((await call(b.publicId + '/follow', 'DELETE')).followers, 0);
      await Follow.insertMany(others.map((o) => ({ following: b._id, follower: o._id })));
      const followers = await call(b.publicId + '/followers');
      assert.equal(followers.players.length, 25);
      assert.equal(
        (await call(b.publicId + '/followers?cursor=' + followers.next)).players.length,
        1,
      );
    } finally {
      server?.close();
      await mongo.disconnect();
      await db.stop();
    }
  },
);
