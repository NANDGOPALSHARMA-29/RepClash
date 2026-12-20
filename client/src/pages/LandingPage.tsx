import { Link } from 'react-router-dom';
import { ArrowRight, Camera, ShieldCheck, Trophy, WifiOff } from 'lucide-react';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

const FEATURES = [
  {
    icon: Camera,
    title: 'On-Device Pose AI',
    description:
      'Real-time push-up counting via MediaPipe Pose Landmarker. Camera frames never leave your device.',
  },
  {
    icon: WifiOff,
    title: 'Offline-First Tracking',
    description:
      'Record sets anywhere with local storage and automatic cloud sync once connectivity returns.',
  },
  {
    icon: Trophy,
    title: 'Built to Compete',
    description:
      'Track daily volume, streaks, and pace on a foundation ready for battles and leaderboards.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-svh flex flex-col bg-canvas text-ink">
      {/* Subtle ambient lime glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-96 bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(200,255,0,0.12),transparent)]"
        aria-hidden="true"
      />

      <header className="relative z-10 w-full max-w-6xl mx-auto flex h-16 sm:h-20 items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandMark />
        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Account links">
          <Link to="/login">
            <Button variant="ghost" size="sm">
              Log in
            </Button>
          </Link>
          <Link to="/signup">
            <Button variant="secondary" size="sm">
              Sign up
            </Button>
          </Link>
        </nav>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-center py-12 sm:py-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-lime-border bg-lime-dim px-3 py-1 text-xs font-medium text-lime mb-6">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% Private · Camera runs locally on device
          </div>

          <h1 className="font-display text-6xl sm:text-7xl lg:text-8xl font-extrabold uppercase leading-[0.9] tracking-tight text-ink">
            Count.
            <br />
            <span className="text-lime">Compete.</span>
            <br />
            Conquer.
          </h1>

          <p className="mt-6 max-w-xl text-base sm:text-lg text-ink-secondary leading-relaxed">
            Precision push-up tracking powered by your device camera. Lock in your form,
            build unbroken daily streaks, and own every single rep.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/dashboard">
              <Button size="lg">
                Open Dashboard
                <ArrowRight className="h-4.5 w-4.5" />
              </Button>
            </Link>
            <Link to="/workout">
              <Button variant="secondary" size="lg">
                <Camera className="h-4.5 w-4.5" />
                Preview Workout
              </Button>
            </Link>
          </div>
        </div>

        <section
          className="mt-16 sm:mt-24 grid gap-4 sm:grid-cols-3"
          aria-label="Core capabilities"
        >
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <Card key={title} padding="lg" className="bg-surface/80">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-dim border border-lime-border text-lime">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-ink">{title}</h2>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{description}</p>
            </Card>
          ))}
        </section>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-line/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-muted">
        <span>REP-CLASH · MVP Build</span>
        <span>Phase 1: Frontend Foundation (Mock Data)</span>
      </footer>
    </div>
  );
}
