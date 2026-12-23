const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { timing, Queue, acceptRep } = require('./dist/services/combatRules');
function event(m, seq = 1, at = 500) {
  return {
    id: m.id,
    seq,
    type: 'push-up',
    at: m.start + at,
    cycle: [
      [at - 400, 150, 20, 155],
      [at - 200, 90, 20, 155],
      [at, 150, 20, 155],
    ],
  };
}
test('production rejects unsafe deployment settings and defaults to secure cookies', () => {
  const { spawnSync } = require('node:child_process');
  function launch(extra) {
    return spawnSync(
      process.execPath,
      [
        '-e',
        `
      const {env} = require(process.argv[1]);
      if (!env.cookieSecure || env.allowedOrigins[0] !== 'https://app.example.org') process.exit(2)
    `,
        require.resolve('./dist/config/env'),
      ],
      {
        cwd: require('node:os').tmpdir(),
        env: {
          NODE_ENV: 'production',
          CLIENT_ORIGIN: 'https://app.example.org/',
          MONGODB_URI: 'mongodb://localhost/test',
          JWT_SECRET: randomUUID(),
          DOTENV_CONFIG_PATH: 'unused-test-env',
          ...extra,
        },
        encoding: 'utf8',
      },
    );
  }
  assert.equal(launch({}).status, 0);
  assert.equal(launch({ COOKIE_SECURE: 'true' }).status, 0);
  assert.match(launch({ COOKIE_SECURE: 'false' }).stderr, /requires secure cookies/);
  assert.match(
    launch({ COOKIE_SECURE: 'true', CLIENT_ORIGIN: 'http://app.example.org' }).stderr,
    /HTTPS origins/,
  );
  assert.match(
    launch({ COOKIE_SECURE: 'true', JWT_SECRET: 'replace-with-sample-secret' }).stderr,
    /private JWT_SECRET/,
  );
});
test('queue boundaries, duplicate joins and independent clocks', () => {
  assert.equal(timing.queue, 30000);
  assert.equal(timing.duration, 30000);
  assert.equal(timing.grace, 10000);
  const q = new Queue();
  assert.equal(q.join('a', 0, timing.queue), undefined);
  assert.equal(q.join('a', 2, timing.queue), undefined);
  assert.equal(q.join('b', 30000, timing.queue), undefined);
  assert.equal(q.join('c', 30001, timing.queue), 'b');
  q.join('d', 30002, timing.queue);
  q.leave('d');
  assert.equal(q.join('e', 30003, timing.queue), undefined);
});
test('one authenticated cycle, never a count or replay', () => {
  const m = { id: randomUUID(), start: 100 },
    p = { score: 0, last: 0, seq: 0 };
  const check = (e, now = 600) => acceptRep(e, m.id, m.start, 3100, now, p);
  const good = event(m);
  for (const raw of [
    null,
    { ...good, count: 3 },
    { ...good, id: randomUUID() },
    { ...good, userId: 'a' },
    { ...good, at: 1 },
  ])
    assert.ok(!check(raw));
  for (const [i, j, v] of [
    [0, 1, 121],
    [1, 1, 140],
    [2, 1, 103],
    [1, 2, 71],
    [2, 3, 114],
    [1, 0, 0],
  ]) {
    const bad = event(m);
    bad.cycle[i][j] = v;
    assert.ok(!check(bad));
  }
  for (const t of [99, 110, 2700, 3100]) assert.ok(!check(good, t));
  assert.ok(check(good));
  assert.ok(!check(good));
  assert.ok(!check(event(m, 2, 510)));
  assert.equal(p.score, 1);
});
test(
  'authenticated rooms, results, reconnect, rematch, restart and cancellation',
  { skip: !process.env.REP_CLASH_MONGO_TEST, timeout: 60000 },
  async () => {
    const mongo = require('mongoose');
    const { MongoMemoryServer } = require('mongodb-memory-server-core');
    const db = await MongoMemoryServer.create();
    const clients = [];
    let io;
    try {
      process.env.MONGODB_URI = db.getUri();
      process.env.JWT_SECRET = 'test-only-combat-key';
      process.env.CLIENT_ORIGIN = 'http://localhost:5173';
      await mongo.connect(db.getUri());
      const { attachCombat } = require('./dist/services/combat');
      const { Battle, battleHistory, initializeBattles } = require('./dist/models/Battle');
      const { User } = require('./dist/models/User');
      const { AUTH_COOKIE_NAME, signAuthToken } = require('./dist/utils/jwt');
      const users = await User.create(
        [0, 1, 2, 3].map((i) => ({
          name: 'Fighter ' + i,
          email: i + '@example.org',
          passwordHash: 'test',
        })),
      );
      const server = require('node:http').createServer();
      io = attachCombat(server, {
        ...timing,
        queue: 500,
        prepare: 3500,
        countdown: 200,
        duration: 1600,
        grace: 550,
        rematch: 1300,
      });
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const url = 'http://127.0.0.1:' + server.address().port;
      function client(i, resume = false, search, handoff) {
        const s = require('../client/node_modules/socket.io-client').io(url, {
          path: '/api/socket.io',
          forceNew: true,
          auth: { resume, search, handoff },
          transports: ['websocket'],
          reconnection: false,
          extraHeaders: {
            Origin: process.env.CLIENT_ORIGIN,
            Cookie: AUTH_COOKIE_NAME + '=' + (i < 0 ? 'bad' : signAuthToken(String(users[i]._id))),
          },
        });
        clients.push(s);
        s.on('combat:state', (v) => (s.snap = v));
        s.on('combat:handoff', (key) => (s.handoff = key));
        s.on('combat:seat', (v) => (s.seat = v));
        s.on('connect_error', (e) => (s.error = e.message));
        s.on('connect', () => s.emit('combat:join'));
        return s;
      }
      async function until(s, phase, check = () => true) {
        for (let n = 0; n < 400; n++) {
          if (s.snap?.phase === phase && check(s.snap)) return s.snap;
          await delay(10);
        }
        assert.fail(phase + ' missing ' + JSON.stringify(s.snap || s.error));
      }
      function action(s, name) {
        s.emit('combat:' + name, { id: s.snap.id });
      }
      async function start(a, b) {
        const [one, two] = await Promise.all([until(a, 'prepare'), until(b, 'prepare')]);
        assert.equal(one.id, two.id);
        assert.ok(!JSON.stringify(one).includes(users[0]._id.toString()));
        action(a, 'ready');
        action(a, 'ready');
        await delay(30);
        assert.equal(a.snap.phase, 'prepare');
        action(b, 'ready');
        const [x, y] = await Promise.all([until(a, 'countdown'), until(b, 'countdown')]);
        assert.equal(x.start, y.start);
        assert.equal(x.end, y.end);
        await until(a, 'live');
        return x;
      }
      const bad = client(-1);
      await new Promise((resolve) => bad.once('connect_error', resolve));
      const single = client(0);
      await until(single, 'waiting');
      await until(client(0), 'cancelled');
      await until(single, 'timeout');
      single.disconnect();
      const waiting = client(0);
      const original = await until(waiting, 'waiting');
      waiting.disconnect();
      await delay(100);
      const resumed = client(0, false, original.search);
      assert.equal((await until(resumed, 'waiting')).until, original.until);
      const replacement = resumed.snap.search;
      resumed.disconnect();
      await delay(550);
      const expired = client(0, false, replacement);
      await until(expired, 'timeout');
      expired.disconnect();
      const quit = client(1);
      await until(quit, 'waiting');
      quit.disconnect();
      await delay(60);
      const group = [0, 1, 2, 3].map((i) => client(i));
      const matches = await Promise.all(group.map((s) => until(s, 'prepare')));
      assert.equal(new Set(matches.map((x) => x.id)).size, 2);
      group.forEach((s) => s.disconnect());
      await delay(100);
      let a = client(0),
        b = client(1);
      const first = await start(a, b);
      const previous = a;
      a = client(0, true, undefined, previous.handoff);
      await until(a, 'live');
      assert.equal(a.snap.id, first.id);
      assert.notEqual(a.handoff, previous.handoff);
      await until(client(0, true, undefined, previous.handoff), 'cancelled');
      await delay(510);
      a.emit('combat:rep', event(first));
      a.emit('combat:rep', event(first));
      b.emit('combat:rep', event(first));
      await until(b, 'live', (v) => v.players.every((p) => p.score === 1));
      a.disconnect();
      await until(b, 'live', (v) => v.players.some((p) => p.away));
      a = client(0, true);
      await until(a, 'live', (v) => v.players[a.seat]?.score === 1);
      await delay(415);
      a.emit('combat:rep', event(first, 2, 950));
      const final = await until(a, 'result');
      assert.equal(final.winner, a.seat);
      assert.equal(final.xp[a.seat], 10);
      a.emit('combat:rep', event(first, 3, 1450));
      action(a, 'rematch');
      await delay(60);
      assert.equal(a.snap.phase, 'result');
      action(b, 'rematch');
      await until(a, 'prepare');
      await start(a, b);
      assert.equal((await until(a, 'result')).winner, -1);
      action(a, 'rematch');
      action(b, 'decline');
      await until(a, 'closed');
      a.disconnect();
      b.disconnect();
      await delay(70);
      a = client(0);
      b = client(1);
      await start(a, b);
      b.disconnect();
      assert.equal((await until(a, 'closed')).message, 'Rematch unavailable');
      a.disconnect();
      const late = client(1, true);
      await until(late, 'cancelled');
      late.disconnect();
      await delay(70);
      const h = await battleHistory(String(users[0]._id));
      assert.deepEqual(
        [h.stats.total, h.stats.wins, h.stats.draws, h.stats.xp, h.stats.reps],
        [3, 2, 1, 10, 2],
      );
      assert.equal(h.recent[0].reason, 'forfeit');
      assert.equal(h.stats.streak, 1);
      assert.equal(h.stats.winRate, 67);
      const loser = await battleHistory(String(users[1]._id));
      assert.equal(loser.stats.losses, 2);
      assert.equal(loser.stats.streak, 0);
      assert.equal(loser.recent[2].against, 2);
      a = client(0);
      b = client(1);
      await start(a, b);
      a.disconnect();
      b.disconnect();
      await delay(750);
      assert.equal(await Battle.countDocuments({ status: 'ended' }), 3);
      assert.equal(await Battle.countDocuments({ status: 'open' }), 0);
      a = client(0);
      b = client(1);
      await until(a, 'prepare');
      await until(b, 'prepare');
      action(a, 'ready');
      action(b, 'ready');
      await until(a, 'countdown');
      b.disconnect();
      await until(a, 'cancelled');
      await Battle.create({ _id: randomUUID(), players: ['a', 'b'], status: 'open' });
      await initializeBattles();
      assert.equal(await Battle.countDocuments({ status: 'open' }), 0);
      a = client(0);
      b = client(1);
      const interrupted = await start(a, b);
      await io.shutdownCombat();
      io = undefined;
      assert.equal((await Battle.findById(interrupted.id)).status, 'void');
      assert.equal(await Battle.countDocuments({ status: 'ended' }), 3);
    } finally {
      clients.forEach((c) => c.disconnect());
      await io?.close();
      await mongo.disconnect();
      await db.stop();
    }
  },
);
