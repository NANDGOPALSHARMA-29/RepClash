import { StreakFlame } from './Streak';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Target, Zap } from 'lucide-react';
import type { Progress } from '../../lib/playerProgress';
import { Card } from '../ui/Card';
type Props = { stats: Progress };
function Bar({ value, target }: { value: number; target: number }) {
  return (
    <div className="h-1.5 rounded-full overflow-hidden bg-white/10">
      <div
        className="h-full rounded-full bg-lime transition-all duration-500"
        style={{ width: Math.min(100, (value * 100) / target) + '%' }}
      />
    </div>
  );
}
export function PlayerPanel({ stats: s }: Props) {
  const milestones = s.badges
    .filter((b) => b.metric === 'streak')
    .sort((a, b) => a.target - b.target);
  const next = milestones.find((m) => !m.done);
  const earned = s.xp - s.levelStart;
  const required = s.nextLevelXp - s.levelStart;
  return (
    <Card
      highlight
      className="grid gap-6 sm:grid-cols-2 bg-linear-to-br from-lime/7 to-transparent"
    >
      <div className="flex flex-col justify-center">
        <div className="flex gap-4 items-center">
          <div
            className="size-20 shrink-0 rounded-full p-1"
            style={{
              background:
                'conic-gradient(var(--color-lime) ' + (earned * 100) / required + '%, #32382f 0)',
            }}
          >
            <div className="rounded-full bg-canvas h-full grid place-content-center text-center">
              <small className="uppercase text-[10px] tracking-widest">Level</small>
              <b className="sport text-lime text-4xl">{s.level}</b>
            </div>
          </div>
          <div className="grow space-y-2">
            <strong className="flex items-center gap-1 text-lg">
              <Zap className="text-lime" size={18} />
              {s.xp.toLocaleString()} XP
            </strong>
            <Bar value={earned} target={required} />
            <p className="text-xs text-ink-secondary">
              {s.nextLevelXp - s.xp} XP to level {s.level + 1}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-center gap-3 sm:border-l sm:pl-6 border-line">
        <div className="flex items-center gap-2">
          <StreakFlame className="size-6" />
          <b>{s.currentStreak} day streak</b>
          <span className="ml-auto text-xs text-ink-secondary">Best · {s.longest}d</span>
        </div>
        {!!milestones.length && (
          <Link to="/profile#achievements" className="border-t border-line pt-4">
            <div className="text-sm">
              <p className="text-xs text-ink-secondary mb-1">
                {next ? 'Next streak reward' : 'Streak collection complete'}
              </p>
              <b style={{ color: next?.color ?? milestones.at(-1)?.color }}>
                {next?.name ?? milestones.at(-1)?.name}
              </b>
              <span className="ml-2 text-xs text-ink-secondary">
                {next ? next.target - s.currentStreak + 'd to go →' : 'View rewards →'}
              </span>
            </div>
          </Link>
        )}
      </div>
    </Card>
  );
}
export function MissionList({ stats }: Props) {
  const morning = stats.badges.find((b) => b.metric === 'mornings' && !b.owned);
  if (!stats.missions.length)
    return (
      <Card>
        <h2 className="font-semibold">Daily missions</h2>
        <p className="text-sm text-ink-secondary mt-2">
          Connect to load the daily schedule. Saved reps still count.
        </p>
      </Card>
    );
  const done = stats.missions.filter((m) => m.done).length;
  return (
    <Card>
      <Link to="/missions" className="flex items-center gap-2 mb-4">
        <Target className="text-lime" size={20} />
        <h2 className="font-semibold">Daily missions</h2>
        <span className="ml-auto text-sm text-lime">
          {done}/{stats.missions.length}
        </span>
        <ArrowUpRight size={16} />
      </Link>
      <div className="flex flex-wrap gap-2 justify-between mb-3 text-xs text-ink-secondary">
        <span>
          Day {stats.missionDay} of {stats.cycleLength}
        </span>
        <span>
          {stats.missions.reduce((sum, m) => sum + (m.done ? m.xp : 0), 0)} /{' '}
          {stats.missions.reduce((sum, m) => sum + m.xp, 0)} bonus XP
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {stats.missions.map((m) => (
          <div key={m.key} className="p-4 rounded-xl bg-white/4 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <b className="text-sm">{m.name}</b>
              <span className="text-lime text-xs font-bold">+{m.xp} XP</span>
            </div>
            <p className="text-xs text-ink-secondary">{m.goal}</p>
            <Bar {...m} />
            <div className="text-xs flex items-center gap-1">
              {m.done ? (
                <>
                  <Check size={14} className="text-lime" />
                  Earned
                </>
              ) : (
                m.value + ' / ' + m.target
              )}
            </div>
          </div>
        ))}
      </div>
      {morning && (
        <div className="mt-4 border-t border-line pt-4 text-sm">
          <div className="flex flex-wrap gap-2 justify-between">
            <b>Morning mission · {morning.name}</b>
            <span style={{ color: morning.color }}>
              {stats.morningDone ? 'Done today · ' : ''}
              {morning.value}/{morning.target}
            </span>
          </div>
          <p className="text-xs text-ink-secondary mt-1">
            Finish a workout with at least one rep from 5 AM to before noon, IST. One credit per
            morning.
          </p>
        </div>
      )}
    </Card>
  );
}
