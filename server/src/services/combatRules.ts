import { z } from 'zod';
import { completion, verify } from './campaign';
export const MATCHMAKING_TIMEOUT_SECONDS = 30;
export const MATCH_DURATION_SECONDS = 30;
export const RECONNECT_SECONDS = 10;
export const timing = {
  queue: MATCHMAKING_TIMEOUT_SECONDS * 1000,
  duration: MATCH_DURATION_SECONDS * 1000,
  grace: RECONNECT_SECONDS * 1000,
  countdown: 3000,
  prepare: 45000,
  rematch: 20000,
};

export class Queue {
  private entries = new Map<string, number>();
  join(id: string, now: number, timeout: number) {
    if (this.entries.has(id)) return;
    for (const [other, until] of this.entries) {
      if (until <= now) continue;
      this.entries.delete(other);
      return other;
    }
    this.entries.set(id, now + timeout);
  }
  leave(id: string) {
    this.entries.delete(id);
  }
}

export const matchKey = z.object({ id: z.uuid() }).strict();
const rep = matchKey.extend({
  type: z.literal('push-up'),
  seq: z.int().positive(),
  at: z.int(),
  cycle: completion.shape.cycles.element,
});
export function acceptRep(
  raw: unknown,
  id: string,
  start: number,
  end: number,
  now: number,
  player: { score: number; seq: number; last: number },
) {
  const parsed = rep.safeParse(raw);
  if (!parsed.success || now < start || now >= end) return false;
  const p = parsed.data,
    finish = p.cycle[2][0];
  if (
    p.id !== id ||
    p.seq <= player.seq ||
    p.at !== start + finish ||
    p.at >= end ||
    now - p.at > 2000 ||
    p.cycle[0][0] < player.last ||
    finish - player.last < 250
  )
    return false;
  try {
    verify(
      {
        cycles: [p.cycle],
        duration: Math.floor((now - start) / 1000),
        attempt: id,
        effort: 'steady',
      },
      now - start,
      1,
    );
  } catch {
    return false;
  }
  player.last = finish;
  player.seq = p.seq;
  player.score++;
  return true;
}
