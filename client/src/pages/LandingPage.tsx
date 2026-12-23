import { useIndiaDay } from '../hooks/useIndiaDay';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  ChartNoAxesCombined,
  Flame,
  CloudCheck,
  Cpu,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  WifiOff,
  Activity,
  PersonStanding,
} from 'lucide-react';
import './landing.css';
import { LandingHeader, LandingLinks } from '../components/layout/LandingHeader';
import { WorkoutPreview } from '../components/workout/WorkoutPreview';
import { DashboardPreview } from '../components/workout/DashboardPreview';
import { BRAND_NAME } from '../lib/brand';
import { Logo } from '../components/ui/Logo';
import heroPhoto from '../assets/hero-pushup.webp';
import { useAuth } from '../context/AuthContext';

const features = [
  [
    ScanLine,
    'Smart Rep Counting',
    'Your camera counts each full push-up, so you can focus on the next one.',
  ],
  [Activity, 'Form Awareness', 'Get live cues on body alignment, depth and arm extension.'],
  [Flame, 'Daily Streaks', 'See how many days in a row you’ve put in the work.'],
  [
    ChartNoAxesCombined,
    'Performance Analytics',
    'Compare your pace and daily volume across sessions.',
  ],
  [
    WifiOff,
    'Offline First',
    'After setup, keep training offline and sync saved sets when you reconnect.',
  ],
  [ShieldCheck, 'Privacy First', 'Your device processes each frame. Your video stays with you.'],
] as const;
const steps = [
  [
    Camera,
    'Allow camera access',
    'Prop your device up to your side and fit your whole body in the frame.',
  ],
  [
    PersonStanding,
    'Start your set',
    'Press Start, hold a straight plank, then lower and push back up.',
  ],
  [
    ChartNoAxesCombined,
    'Review your progress',
    'Check your reps, time and pace. Save the set to your workout history.',
  ],
] as const;
function useReveals() {
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: 'instant' });
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('shown');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -5%' },
    );
    const blocks = document.querySelectorAll('.landing [data-reveal]');
    blocks.forEach((block) => {
      block.classList.add('observed');
      observer.observe(block);
    });
    return () => {
      observer.disconnect();
      blocks.forEach((block) => block.classList.remove('observed'));
    };
  }, []);
}

export function LandingPage() {
  const today = useIndiaDay();
  const { user } = useAuth();
  useReveals();
  const start = user ? '/workout' : '/signup';
  return (
    <div className="landing" id="home">
      <LandingHeader signedIn={!!user} start={start} />
      <main>
        <section className="hero">
          <img className="hero-photo" src={heroPhoto} alt="" fetchPriority="high" />
          <div className="hero-layout wrap">
            <div className="pitch">
              <svg viewBox="0 0 110 40" className="rep-wave" aria-hidden="true">
                {[4, 9, 5, 17, 10, 6, 21, 34, 16, 29, 40, 24, 10, 7, 16, 10, 4, 7, 3].map(
                  (height, i) => (
                    <path
                      key={i}
                      d={`M${i * 6 + 1} ${20 - height / 2}v${height}`}
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  ),
                )}
              </svg>
              <h1>
                <span>Get stronger,</span> <span className="text-lime">one rep</span>{' '}
                <span>at a time.</span>
              </h1>
              <Link className="action" to={start}>
                Start Training <ArrowRight size={18} />
              </Link>
              <p>Count. Compete. Conquer.</p>
            </div>
          </div>
        </section>

        <section className="wrap chapter experience" data-reveal>
          <div>
            <p className="eyebrow">Camera preview</p>
            <h2 className="sport">
              See the <span>full rep.</span>
            </h2>
            <p>
              Set your phone to the side. Lower, then press back up. Toggle the overlay to see the
              joints tracked during a set.
            </p>
            <Link className="text-link" to={start}>
              Try the counter <ArrowRight size={18} />
            </Link>
          </div>
          <WorkoutPreview />
        </section>
        <section className="wrap chapter" id="features">
          <div data-reveal>
            <p className="eyebrow">Features</p>
            <h2 className="sport">
              Train with <span>feedback.</span>
            </h2>
          </div>
          <div className="feature-grid">
            {features.map(([Icon, title, copy], i) => (
              <article key={title} data-reveal style={{ transitionDelay: (i % 3) * 65 + 'ms' }}>
                <div className="feature-card">
                  <Icon size={27} />
                  <h3>{title}</h3>
                  <p>{copy}</p>
                  {i === 0 && (
                    <div className="rep-detail" aria-hidden="true">
                      <ScanLine />
                      <b className="sport">+1</b>
                    </div>
                  )}
                  {i === 1 && (
                    <svg className="form-detail" viewBox="0 0 160 50" aria-hidden="true">
                      <path
                        d="M5 42L48 7 98 21 155 36"
                        stroke="currentColor"
                        strokeWidth="2"
                        fill="none"
                      />
                      {[
                        [5, 42],
                        [48, 7],
                        [98, 21],
                        [155, 36],
                      ].map(([x, y]) => (
                        <circle key={x} cx={x} cy={y} r="4" fill="currentColor" />
                      ))}
                    </svg>
                  )}
                  {i === 2 && (
                    <div className="days-detail" aria-hidden="true">
                      {'MTWTFSS'.split('').map((day, n) => (
                        <span key={n}>{day}</span>
                      ))}
                    </div>
                  )}
                  {i === 3 && (
                    <div className="bars-detail" aria-hidden="true">
                      {[30, 60, 46, 70, 54, 88, 100].map((height) => (
                        <i key={height} style={{ height: height + '%' }} />
                      ))}
                    </div>
                  )}
                  {i === 4 && <CloudCheck className="cloud-detail" aria-hidden="true" />}
                  {i === 5 && <LockKeyhole className="lock-detail" aria-hidden="true" />}
                </div>
              </article>
            ))}
          </div>
        </section>
        <section id="how" className="wrap chapter">
          <div data-reveal>
            <p className="eyebrow">How it works</p>
            <h2 className="sport">
              From setup to <span>your first set.</span>
            </h2>
          </div>
          <ol className="timeline" data-reveal>
            {steps.map(([Icon, title, copy], index) => (
              <li key={title}>
                <div>
                  <b className="sport">0{index + 1}</b>
                  <Icon size={30} />
                </div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="wrap chapter experience" data-reveal>
          <div>
            <p className="eyebrow">Performance analytics</p>
            <h2 className="sport">
              Every rep <span>counts.</span>
            </h2>
            <p>
              See how your pace changes from set to set. Compare daily totals and follow your streak
              through the week.
            </p>
            <Link className="text-link" to={user ? '/dashboard' : start}>
              {user ? 'See my overview' : 'Start tracking'} <ArrowRight size={18} />
            </Link>
          </div>
          {user ? (
            <DashboardPreview />
          ) : (
            <div className="space-y-4">
              <p className="eyebrow">Arena + Feed</p>
              <h3>Chase a record together</h3>
              <p>
                Race your best pace, clear campaign bosses and climb the weekly league. Follow other
                players to see their records and leave a little respect.
              </p>
              <Link className="action secondary" to="/activity">
                Sign in to see your feed
              </Link>
            </div>
          )}
        </section>
        {user && (
          <section className="wrap chapter" data-reveal>
            <p className="eyebrow">Arena + Feed</p>
            <h2 className="sport">
              Bring a <span>rival.</span>
            </h2>
            <div className="flex flex-wrap gap-4">
              <Link className="action" to="/clash">
                Open Arena
              </Link>
              <Link className="action secondary" to="/activity">
                See your feed
              </Link>
            </div>
          </section>
        )}
        <section id="privacy" className="wrap chapter privacy" data-reveal>
          <div className="device" aria-hidden="true">
            <div>
              <Camera />
              <span />
              <ShieldCheck size={90} />
              <span />
              <Cpu />
            </div>
          </div>
          <div>
            <p className="eyebrow">Privacy first</p>
            <h2 className="sport">
              Your Camera.
              <br />
              Your Device.
              <br />
              <span>Your Privacy.</span>
            </h2>
            <p>
              Pose tracking runs on your device. Camera frames are never uploaded. Only saved
              workout results sync to your account.
            </p>
          </div>
        </section>
        <section className="finish" data-reveal>
          <h2 className="sport">
            Stop Counting Days.
            <br />
            <span>Start Counting Reps.</span>
          </h2>
          <Link className="action" to={start}>
            Get Started <ArrowRight size={21} />
          </Link>
        </section>
      </main>
      <footer className="wrap">
        <div>
          <a className="brand-link" href="#home">
            <Logo animated />
          </a>
          <p>Count. Compete. Conquer.</p>
        </div>
        <nav aria-label="Footer">
          <LandingLinks />
        </nav>
        <small>© {today.slice(0, 4)} {BRAND_NAME}</small>
      </footer>
    </div>
  );
}
