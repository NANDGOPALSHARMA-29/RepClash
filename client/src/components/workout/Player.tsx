import { motion, useReducedMotion } from 'motion/react';
import { StatNumber } from '../ui/StatNumber';
import { StreakFlame } from './Streak';
import { Check, Target, Zap } from 'lucide-react';
import type { Progress } from '../../lib/playerProgress';
import { Card } from '../ui/Card';
type Props = { stats: Progress };
export function Bar({
  value,
  target,
  segmented = false,
}: {
  value: number;
  target: number;
  segmented?: boolean;
}) {
  const reduced = useReducedMotion();
  const ratio = target > 0 ? Math.min(1, Math.max(0, value / target)) : 0;
  return (
    <div
      className={
        segmented ? 'goal-track h-2 mb-4 bg-line' : 'h-1.5 rounded-full overflow-hidden bg-white/10'
      }
    >
      <motion.div
        className="h-full origin-left rounded-[inherit] bg-lime"
        initial={reduced ? false : { scaleX: 0 }}
        animate={{ scaleX: ratio }}
        transition={{ duration: reduced ? 0 : 0.42, ease: 'easeOut' }}
      />
    </div>
  );
}
export function PlayerPanel({ stats: s, expand }: Props & { expand: () => void }) {
  const milestones = s.badges
    .filter((b) => b.metric === 'streak')
    .sort((a, b) => a.target - b.target);
  const next = milestones.find((m) => !m.done);
  const earned = s.xp - s.levelStart;
  const required = s.nextLevelXp - s.levelStart;
  return (
    <div className="space-y-2">
      <div className="flex justify-between gap-2 items-center text-xs text-ink-secondary">
        <strong className="flex gap-1 items-center text-lime">
          <Zap size={15} />
          <StatNumber value={s.xp} /> XP
        </strong>
        {s.nextLevelXp - s.xp} XP to level {s.level + 1}
      </div>
      <Bar value={earned} target={required} />
      {next && (
        <a
          className="flex items-center gap-2 text-xs text-ink-secondary py-2"
          href="#achievements"
          onClick={expand}
        >
          <StreakFlame className="size-5" />
          {next.name} · {next.target - s.currentStreak} more{' '}
          {next.target - s.currentStreak === 1 ? 'day' : 'days'}
        </a>
      )}
    </div>
  );
}
export function MissionList({ stats }: Props) {
  const morning = stats.badges.find((b) => b.metric === 'mornings' && !b.owned);
  if (!stats.missions.length)
    return (
      <Card>
        <h2 className="section-title">Daily missions</h2>
        <p className="text-sm text-ink-secondary mt-2">
          Connect to load the daily schedule. Saved reps still count.
        </p>
      </Card>
    );
  const done = stats.missions.filter((m) => m.done).length;
  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <Target className="text-lime" size={20} />
        <h2 className="section-title">Daily missions</h2>
        <span className="ml-auto text-sm text-lime">
          {done}/{stats.missions.length}
        </span>
      </div>
      <div className="flex flex-wrap gap-2 justify-between mb-3 text-xs text-ink-secondary">
        <span>
          Day {stats.missionDay} of {stats.cycleLength}
        </span>
        <span>
          {stats.missions.reduce((sum, m) => sum + (m.done ? m.xp : 0), 0)} /{' '}
          {stats.missions.reduce((sum, m) => sum + m.xp, 0)} bonus XP
        </span>
      </div>
      <div className="divide-y divide-line">
        {stats.missions.map((m) => (
          <div key={m.key} className="py-3 space-y-2">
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
