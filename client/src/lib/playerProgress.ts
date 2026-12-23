import { dateKey, DAY, indiaDate, morningDate } from './indiaTime';
import { scheduleFor, type MissionPlan } from './missionSchedule';
import type { WorkoutEvidence } from '../types/workout';
import { emptyCollection, type Collection } from './achievements';
export type RecordSet = { reps: number; duration: number };
type Session = RecordSet &
  WorkoutEvidence & {
    morningDate?: string;
    ghostWin?: boolean;
    completedAt: string;
    clientSessionId: string;
  };
export type Day = {
  camera?: number;
  wins?: number;
  mornings?: (string | null)[];
  _id: string;
  reps: number;
  sessions: number;
  sets: number;
  best: number;
};
export type BattleStats = {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  best: number;
  reps: number;
  streak: number;
  xp: number;
  winRate: number;
};
export type CombatHistory = {
  duration: number;
  stats: BattleStats;
  recent: {
    id: string;
    opponent: string;
    score: number;
    against: number;
    result: string;
    xp: number;
    finished: number;
    reason: string;
  }[];
};
export type HistoryStats = {
  combat?: CombatHistory;
  portrait?: string;
  missionPlans?: MissionPlan[];
  days: Day[];
  achievements?: Collection;
  ghost?: RecordSet | null;
};
export function levelProgress(xp: number) {
  let level = 1;
  let levelStart = 0;
  let nextLevelXp = 500;
  // Level 3 costs another 300 XP, then each step costs 100 more.
  while (xp >= nextLevelXp) {
    levelStart = nextLevelXp;
    level++;
    nextLevelXp += (level + 1) * 100;
  }
  return { level, levelStart, nextLevelXp };
}

export const REP_XP = 5;
export function buildProgress(sessions: Session[], history?: HistoryStats, now = Date.now()) {
  const missionPlans = history?.missionPlans ?? [];
  const map = new Map(history?.days.map((d) => [d._id, { ...d }]));
  let ghost = history?.ghost ?? null;
  const ids = new Set<string>();
  for (const s of sessions) {
    if (ids.has(s.clientSessionId)) continue;
    ids.add(s.clientSessionId);
    const key = dateKey(Date.parse(s.completedAt));
    const day = map.get(key) ?? { _id: key, reps: 0, sessions: 0, sets: 0, best: 0 };
    if (s.reps > 0) {
      if (s.cameraCounted) day.camera = (day.camera ?? 0) + 1;
      if (
        s.ghostWin ??
        (s.ghostTarget && s.duration === s.ghostTarget.duration && s.reps > s.ghostTarget.reps)
      )
        day.wins = (day.wins ?? 0) + 1;
      const morning = morningDate(Date.parse(s.completedAt));
      if (morning) day.mornings = [...new Set([...(day.mornings ?? []), morning])];
    }
    day.sessions++;
    day.reps += s.reps;
    if (s.reps > 0) day.sets++;
    day.best = Math.max(day.best, s.reps);
    map.set(key, day);
    if (
      s.duration > 0 &&
      s.reps > 0 &&
      (!ghost || s.reps > ghost.reps || (s.reps === ghost.reps && s.duration < ghost.duration))
    )
      ghost = { reps: s.reps, duration: s.duration };
  }
  const today = dateKey(now);
  const days = [...map.values()].sort((a, b) => a._id.localeCompare(b._id));
  const mornings = new Set<string>();
  let camera = 0,
    wins = 0,
    returns = 0;
  let xp = history?.combat?.stats.xp ?? 0,
    best = 0,
    longest = 0,
    run = 0,
    last = 0,
    total = 0,
    count = 0,
    clears = 0;
  for (const day of days) {
    count += day.sessions;
    if (!day.reps) continue;
    total += day.reps;
    best = Math.max(best, day.best);
    const { tasks } = scheduleFor(missionPlans, day._id, day);
    xp += day.reps * REP_XP + tasks.reduce((n, m) => n + (m.done ? m.xp : 0), 0);
    if (tasks.length && tasks.every((m) => m.done)) clears++;
    if (day._id > today) continue;
    const time = Date.parse(day._id);
    camera += day.camera ?? 0;
    wins += day.wins ?? 0;
    for (const morning of day.mornings ?? []) if (morning) mornings.add(morning);
    if (last && time - last > DAY) returns++;
    run = time - last === DAY ? run + 1 : 1;
    last = time;
    longest = Math.max(longest, run);
  }
  const currentStreak = last >= Date.parse(today) - DAY ? run : 0;
  const achievements = history?.achievements ?? emptyCollection;
  const values = {
    camera,
    wins,
    returns,
    mornings: mornings.size,
    streak: longest,
    total,
    best,
    clears,
  };
  const unlocked = new Set(achievements.owned);
  const badges = achievements.items.map((item) => {
    const value = item.metric === 'league' ? 0 : values[item.metric],
      owned = unlocked.has(item.key);
    return { ...item, value, owned, done: owned || value >= item.target };
  });
  const current = scheduleFor(missionPlans, today, map.get(today));
  const weeklyActivity = Array.from({ length: 7 }, (_, i) => {
    const time = now - (6 - i) * DAY,
      date = dateKey(time),
      entry = map.get(date);
    return {
      date,
      label: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][indiaDate(time).getUTCDay()]!,
      reps: entry?.reps ?? 0,
      sessions: entry?.sessions ?? 0,
    };
  });
  return {
    combat: history?.combat,
    portrait: history?.portrait,
    days,
    morningDone: mornings.has(today),
    ghost,
    best,
    xp,
    ...levelProgress(xp),
    longest,
    missionPlans,
    missionDay: current.number,
    cycleLength: current.length,
    missions: current.tasks,
    badges,
    achievements,
    currentStreak,
    weeklyActivity,
    todayReps: map.get(today)?.reps ?? 0,
    todaySessions: map.get(today)?.sessions ?? 0,
    lifetimeReps: total,
    lifetimeSessions: count,
  };
}
export type Progress = ReturnType<typeof buildProgress>;
export function ghostReps(record: RecordSet, elapsed: number) {
  return Math.floor((record.reps * Math.min(elapsed, record.duration)) / record.duration);
}
export function sessionRewards(before: Progress, session: Session) {
  const when = Date.parse(session.completedAt);
  const after = buildProgress([session], before, when);
  const prior = scheduleFor(
    before.missionPlans,
    dateKey(when),
    before.days.find((day) => day._id === dateKey(when)),
  ).tasks;
  return {
    xp: after.xp - before.xp,
    level: after.level > before.level ? after.level : null,
    record: session.reps > before.best,
    missions: after.missions.filter((m, i) => m.done && !prior[i]?.done),
    badges: after.badges.filter(
      (b) => b.done && !b.owned && !before.badges.some((old) => old.key === b.key && old.done),
    ),
  };
}
