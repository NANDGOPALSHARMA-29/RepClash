import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import cookieParser from 'cookie-parser';
import { env } from '../config/env';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt';
import { User } from '../models/User';
import { LeagueResult } from '../models/League';
import { publicStats } from './workoutStats';
import { portraitsFor } from './portraits';
import { Battle, battleHistory } from '../models/Battle';
import { Queue, timing, acceptRep, matchKey } from './combatRules';

async function profile(id: string) {
  const user = await User.findById(id).orFail();
  const [workout, portraits, league, { stats }] = await Promise.all([
    publicStats(user._id),
    portraitsFor([user._id]),
    LeagueResult.findOne({ userId: user._id }).sort({ start: -1 }).lean(),
    battleHistory(id),
  ]);
  return {
    name: user.name,
    portrait: portraits.get(id),
    rank: league?.rank,
    streak: workout.currentStreak,
    xp: workout.lifetimeReps * 5 + workout.missionXp + stats.xp,
    stats,
  };
}
type Profile = Awaited<ReturnType<typeof profile>>;
type Player = {
  id: string;
  info: Profile;
  socket?: Socket;
  away: number;
  disconnects: number;
  score: number;
  last: number;
  seq: number;
  ready: boolean;
  again: boolean;
};
type Match = {
  id: string;
  players: Player[];
  phase: 'creating' | 'prepare' | 'countdown' | 'live' | 'saving' | 'result';
  until: number;
  start: number;
  end: number;
  winner: number;
  reason: string;
  finished: number;
  xp: number[];
};

export function attachCombat(http: HttpServer, t = timing) {
  const writes = new Set<Promise<unknown>>();
  let stopping = false;
  function track(write: Promise<unknown>) {
    writes.add(write);
    void write.catch(console.error).finally(() => writes.delete(write));
  }
  const io = new Server(http, {
    path: '/api/socket.io',
    serveClient: false,
    transports: ['websocket'],
    maxHttpBufferSize: 4096,
    pingInterval: 3000,
    pingTimeout: 4000,
    allowRequest: (req, done) =>
      done(null, !!req.headers.origin && env.allowedOrigins.includes(req.headers.origin)),
  });
  io.engine.use(cookieParser());
  io.use(async (socket, next) => {
    try {
      const token = (socket.request as typeof socket.request & { cookies: Record<string, string> })
        .cookies[AUTH_COOKIE_NAME]!;
      const { sub } = verifyAuthToken(token);
      socket.data.token = token;
      socket.data.id = sub;
      // A brief network handoff should not reload the entire player profile.
      const player = active.get(sub)?.players.find((p) => p.id === sub);
      socket.data.info = player?.info ?? (await profile(sub));
      if (stopping) return next(new Error('Server restarting'));
      next();
    } catch {
      next(new Error('Cannot verify account. Sign in and retry.'));
    }
  });
  const sessions = new Map<string, Socket>(),
    queue = new Queue(),
    waiting = new Map<string, number>();
  // Disconnected searches keep their deadline, never their eligibility to match.
  const interrupted = new Map<string, { key: string; until: number }>();
  const active = new Map<string, Match>(),
    rooms = new Set<Match>();
  function send(s: Socket | undefined, phase: string, extra = {}) {
    s?.emit('combat:state', { phase, now: Date.now(), ...extra });
    if (phase === 'cancelled' || phase === 'timeout' || phase === 'closed') s?.disconnect(true);
  }
  function publish(m: Match) {
    io.to(m.id).emit('combat:state', {
      phase: m.phase,
      now: Date.now(),
      id: m.id,
      start: m.start,
      end: m.end,
      until: m.until,
      finished: m.finished,
      winner: m.winner,
      reason: m.reason,
      xp: m.xp,
      players: m.players.map(({ info, ready, again, score, seq, away }) => ({
        ...info,
        ready,
        again,
        score,
        seq,
        away,
      })),
    });
  }
  function release(m: Match, message: string) {
    if (!rooms.delete(m)) return;
    for (const p of m.players) {
      active.delete(p.id);
      p.socket?.leave(m.id);
      if (message !== 'Rematch accepted') {
        send(p.socket, m.phase === 'result' ? 'closed' : 'cancelled', { message });
      }
    }
    if (m.phase !== 'result')
      track(
        Battle.updateOne(
          { _id: m.id, status: 'open' },
          { $set: { status: 'void', reason: message, expires: new Date(Date.now() + 86400000) } },
        ).exec(),
      );
  }
  function bind(m: Match, p: Player, s: Socket) {
    p.socket = s;
    p.away = 0;
    s.join(m.id);
    s.emit('combat:seat', m.players.indexOf(p));
  }
  async function pair(a: string, b: string) {
    const players = [a, b].map((id) => {
      const socket = sessions.get(id)!;
      waiting.delete(id);
      return {
        id,
        socket,
        info: socket.data.info as Profile,
        ready: false,
        again: false,
        score: 0,
        seq: 0,
        last: 0,
        away: 0,
        disconnects: 0,
      };
    });
    const m: Match = {
      id: randomUUID(),
      phase: 'creating',
      players,
      start: 0,
      end: 0,
      until: Date.now() + t.prepare,
      finished: 0,
      winner: -1,
      reason: '',
      xp: [],
    };
    rooms.add(m);
    for (const p of players) {
      active.set(p.id, m);
      bind(m, p, p.socket);
    }
    publish(m);
    try {
      await Battle.create({
        _id: m.id,
        players: [a, b],
        names: players.map((p) => p.info.name),
        status: 'open',
        expires: new Date(Date.now() + 86400000),
      });
      if (!rooms.has(m)) {
        // Disconnect can win the race with the original insert.
        await Battle.updateOne(
          { _id: m.id, status: 'open' },
          { $set: { status: 'void', reason: 'Cancelled during preparation' } },
        );
        return;
      }
      m.phase = 'prepare';
      publish(m);
    } catch {
      release(m, 'Could not create battle. Retry.');
    }
  }
  async function finish(m: Match, forfeit = -1) {
    if (m.phase !== 'live') return;
    m.phase = 'saving';
    publish(m);
    const scores = m.players.map((p) => p.score);
    m.finished = Math.min(Date.now(), m.end);
    m.reason = forfeit < 0 ? 'time' : 'forfeit';
    m.winner =
      forfeit >= 0 ? 1 - forfeit : scores[0] === scores[1] ? -1 : scores[0]! > scores[1]! ? 0 : 1;
    m.xp = scores.map((v, i) => (i === forfeit ? 0 : v * 5));
    try {
      const updated = await Battle.updateOne(
        { _id: m.id, status: 'open' },
        {
          $set: {
            status: 'ended',
            scores,
            start: m.start,
            end: m.end,
            finished: m.finished,
            reason: m.reason,
            winner: m.winner,
            xp: m.xp,
            disconnects: m.players.map((p) => p.disconnects),
          },
          $unset: { expires: 1 },
        },
      );
      if (!updated.modifiedCount) throw Error('Match closed');
      // A committed result must not depend on another round trip to MongoDB.
      m.players.forEach((p, i) => {
        const stats = p.info.stats;
        const won = i === m.winner;
        stats.total++;
        if (won) stats.wins++;
        else if (m.winner === -1) stats.draws++;
        else stats.losses++;
        stats.streak = won ? stats.streak + 1 : 0;
        stats.winRate = Math.round((100 * stats.wins) / stats.total);
        stats.best = Math.max(stats.best, p.score);
        stats.reps += p.score;
        stats.xp += m.xp[i]!;
        p.info.xp += m.xp[i]!;
      });
      m.phase = 'result';
      m.until = Date.now() + t.rematch;
      publish(m);
      if (m.players.some((p) => !p.socket)) release(m, 'Rematch unavailable');
    } catch {
      release(m, 'Result unavailable. Check battle history before retrying.');
    }
  }
  function advance(m: Match, now: number) {
    if (m.phase === 'saving') return;
    if (m.phase === 'countdown' && now >= m.start) {
      m.phase = 'live';
      publish(m);
    }
    if (m.phase === 'live') {
      const missing = m.players.filter((p) => p.away);
      if (missing.some((p) => now >= p.away)) {
        if (missing.length === 2) release(m, 'Both players disconnected. No contest.');
        else track(finish(m, m.players.indexOf(missing[0]!)));
      } else if (!missing.length && now >= m.end) track(finish(m));
    } else if (now >= m.until)
      release(m, m.phase === 'result' ? 'Rematch expired' : 'Preparation expired');
  }
  function leaveQueue(id: string) {
    queue.leave(id);
    waiting.delete(id);
  }
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [id, search] of interrupted) if (now >= search.until) interrupted.delete(id);
    for (const [id, until] of waiting)
      if (now >= until) {
        leaveQueue(id);
        const waitingSocket = sessions.get(id);
        send(waitingSocket, 'timeout');
      }
    for (const m of rooms) advance(m, now);
  }, 50);
  timer.unref();
  http.once('close', () => clearInterval(timer));
  io.on('connection', (s) => {
    const id: string = s.data.id;
    const previous = sessions.get(id);
    const key = s.handshake.auth?.handoff;
    // Only a socket with the same authenticated account and private, rotating
    // handoff key can replace a half-open connection before heartbeat timeout.
    if (previous && typeof key === 'string' && key === previous.data.handoff) {
      previous.disconnect(true);
    }
    if (sessions.has(id)) {
      send(s, 'cancelled', { message: 'Combat already open on another device.' });
      return;
    }
    sessions.set(id, s);
    s.data.handoff = randomUUID();
    s.emit('combat:handoff', s.data.handoff);
    const idle = setTimeout(() => s.disconnect(true), 10000);
    idle.unref();
    s.once('disconnect', () => clearTimeout(idle));
    let windowStart = Date.now(),
      events = 0;
    s.use((_, next) => {
      try {
        verifyAuthToken(s.data.token);
      } catch {
        s.disconnect();
        return;
      }
      if (Date.now() - windowStart > 1000) {
        events = 0;
        windowStart = Date.now();
      }
      if (++events > 20) {
        s.disconnect();
        return;
      }
      next();
    });
    s.on('combat:clock', (ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });
    s.on('combat:join', () => {
      if (s.data.joined) return;
      clearTimeout(idle);
      s.data.joined = true;
      const now = Date.now();
      const m = active.get(id);
      if (m) {
        advance(m, now);
        if (!rooms.has(m))
          return send(s, 'cancelled', { message: 'Battle closed. Check history.' });
        const p = m.players.find((v) => v.id === id)!;
        if (m.phase === 'saving' || m.phase === 'result')
          return send(s, 'cancelled', { message: 'Match finished. Check battle history.' });
        if (!p.socket) {
          bind(m, p, s);
          s.data.info = p.info;
        }
        publish(m);
        return;
      }
      if (s.handshake.auth?.resume)
        return send(s, 'cancelled', { message: 'Match no longer active. Check history.' });
      if (waiting.has(id)) return;
      const saved = interrupted.get(id);
      const resumeKey = s.handshake.auth?.search;
      if (resumeKey && (!saved || saved.key !== resumeKey || saved.until <= now))
        return send(s, 'timeout');
      const until = resumeKey && saved ? saved.until : now + t.queue;
      interrupted.delete(id);
      const other = queue.join(id, now, until - now);
      if (other) track(pair(other, id));
      else {
        s.data.search = randomUUID();
        waiting.set(id, until);
        send(s, 'waiting', { until, search: s.data.search });
      }
    });
    function command(raw: unknown, action: (m: Match, p: Player) => void) {
      const key = matchKey.safeParse(raw),
        m = active.get(id);
      if (!key.success || !m || key.data.id !== m.id) return;
      advance(m, Date.now());
      const p = m.players.find((v) => v.socket === s);
      if (p && rooms.has(m)) action(m, p);
    }
    s.on('combat:ready', (raw) =>
      command(raw, (m, p) => {
        if (m.phase !== 'prepare' || p.ready) return;
        p.ready = true;
        if (m.players.every((v) => v.ready && v.socket?.connected)) {
          m.phase = 'countdown';
          m.start = Date.now() + t.countdown;
          m.end = m.start + t.duration;
          m.until = m.start;
        }
        publish(m);
      }),
    );
    s.on('combat:rep', (raw) => {
      const m = active.get(id),
        p = m?.players.find((v) => v.socket === s);
      if (!m || !p) return;
      const now = Date.now();
      advance(m, now);
      if (rooms.has(m) && m.phase === 'live' && acceptRep(raw, m.id, m.start, m.end, now, p))
        publish(m);
      else s.emit('combat:rejected');
    });
    s.on('combat:rematch', (raw) =>
      command(raw, (m, p) => {
        if (m.phase !== 'result' || p.again) return;
        p.again = true;
        if (m.players.every((v) => v.again && v.socket?.connected)) {
          const [a, b] = m.players;
          release(m, 'Rematch accepted');
          track(pair(a!.id, b!.id));
        } else publish(m);
      }),
    );
    s.on('combat:decline', (raw) =>
      command(raw, (m) => {
        if (m.phase === 'result') release(m, 'Rematch declined');
      }),
    );
    s.on('disconnect', () => {
      sessions.delete(id);
      const until = waiting.get(id);
      if (until && until > Date.now()) interrupted.set(id, { key: s.data.search, until });
      leaveQueue(id);
      const m = active.get(id);
      if (!m) return;
      advance(m, Date.now());
      const p = m.players.find((v) => v.socket === s);
      if (!rooms.has(m) || !p) return;
      p.socket = undefined;
      if (m.phase === 'saving') return;
      if (m.phase !== 'live') return release(m, 'Opponent left');
      p.away = Date.now() + t.grace;
      p.disconnects++;
      publish(m);
    });
  });
  async function shutdownCombat() {
    stopping = true;
    clearInterval(timer);
    for (const m of rooms) {
      advance(m, Date.now());
      if (m.phase !== 'saving') release(m, 'Server restarting. Battle closed.');
    }
    await io.close();
    await Promise.allSettled(writes);
  }
  return Object.assign(io, { shutdownCombat });
}
