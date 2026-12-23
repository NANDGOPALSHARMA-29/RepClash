import { Swords } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CombatHistory } from '../../lib/playerProgress';
import { Card } from '../ui/Card';

export function LiveCombatCard({ combat }: { combat?: CombatHistory }) {
  return (
    <Card highlight className="relative isolate overflow-hidden space-y-3">
      <Swords
        aria-hidden="true"
        className="absolute -right-3 -top-3 -z-10 size-32 text-lime/10"
        strokeWidth={1}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="eyeline text-lime">Live combat</span>
        {combat && (
          <span className="text-xs font-semibold">
            {combat.stats.wins} wins · {combat.stats.losses} losses
          </span>
        )}
      </div>
      <h2 className="sport text-4xl sm:text-5xl">1v1 push-up battle</h2>
      <p className="text-sm text-ink-secondary">
        {combat?.duration ?? 30}s · Camera and internet required
      </p>
      <Link className="action w-full" to="/clash/live">
        <Swords size={20} /> Find opponent
      </Link>
    </Card>
  );
}
