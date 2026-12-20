import { Link } from 'react-router-dom';
import { ArrowLeft, Calendar, Gauge, RotateCcw, Timer, Trophy } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatTile } from '../components/ui/StatTile';
import { MOCK_SESSIONS } from '../data/mockData';
import { formatDuration, formatRpm, formatSessionDate } from '../lib/format';

export function WorkoutSummaryPage() {
  const sample = MOCK_SESSIONS[0];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>
        <Badge tone="lime">Preview</Badge>
      </div>

      <Card highlight padding="lg" className="text-center">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-dim border border-lime-border text-lime mb-4">
          <Trophy className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-ink">
          Session Complete
        </h1>
        <p className="mt-1 text-sm text-ink-muted">Sample workout summary layout (Phase 1)</p>

        <div className="mt-6 font-display text-8xl font-extrabold leading-none text-lime tabular-nums">
          {sample.reps}
        </div>
        <p className="mt-1 text-xs uppercase tracking-widest text-ink-secondary">Total Push-Ups</p>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatTile label="Duration" value={formatDuration(sample.duration)} icon={Timer} />
        <StatTile
          label="Avg Pace"
          value={formatRpm(sample.reps, sample.duration)}
          sublabel="Reps per minute"
          icon={Gauge}
        />
        <StatTile
          label="Completed"
          value={formatSessionDate(sample.completedAt).split(',')[0] ?? 'Today'}
          sublabel={formatSessionDate(sample.completedAt).split(',')[1]?.trim()}
          icon={Calendar}
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Link to="/dashboard" className="flex-1">
          <Button size="lg" fullWidth>
            Done
          </Button>
        </Link>
        <Link to="/workout" className="flex-1">
          <Button variant="secondary" size="lg" fullWidth>
            <RotateCcw className="h-4.5 w-4.5" />
            New Workout
          </Button>
        </Link>
      </div>
    </div>
  );
}
