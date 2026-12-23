import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowUp, Camera, Check, Crown, Crosshair, Gift, Lock, Moon,
  Swords, X, Trees, Mountain, Castle, CloudLightning, Snowflake, Sun, Flame, Flag, Trophy,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';
import type { World, Level, Progress, JourneyMap, Challenge, Outcome, Quest } from '../lib/campaign';
import { useIndiaDay } from '../hooks/useIndiaDay';
import './campaign.css';

const pad = (n: number) => String(n).padStart(2, '0');
const symbols = [Trees, Flag, Flame, Sun, Snowflake, Moon, CloudLightning, Castle, Swords, Trophy];
const theme = (chapter: World) => ({ '--world': chapter.color }) as CSSProperties;
const scroll = (id: string, center = false) => document.getElementById(id)?.scrollIntoView({
  block: center ? 'center' : 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
});

function useResource<T>(url: string, enabled = true) {
  const [response, setResponse] = useState<{ url: string; data?: T; error?: string }>();
  const [revision, retry] = useState(0);
  const current = response?.url === url ? response : undefined;
  const loaded = current?.data !== undefined;
  useEffect(() => {
    if (!url || !enabled || loaded) return;
    const controller = new AbortController();
    api.get<T>('/campaign/' + url, { signal: controller.signal, timeout: 12000 })
      .then(({ data }) => { if (!controller.signal.aborted) setResponse({ url, data }); })
      .catch(err => { if (!controller.signal.aborted) setResponse({ url, error: getApiErrorMessage(err) }); });
    return () => controller.abort();
  }, [url, revision, enabled, loaded]);
  return {
    data: current?.data,
    status: current?.error
      ? <button className="action secondary" onClick={() => retry(n => n + 1)}>{current.error} · Retry</button>
      : <p className="text-ink-secondary p-5 text-center" role="status">Loading journey…</p>,
  };
}

function Sheet({ children, close, title }: { children: ReactNode; close: () => void; title: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = before; };
  }, []);
  return (
    <dialog className="journey-sheet" aria-label={title} ref={ref} onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="space-y-4 p-4 sm:p-6">
        <button className="float-right rounded-xl bg-surface-raised p-3" aria-label="Close" onClick={close}><X size={18}/></button>
        {children}
      </div>
    </dialog>
  );
}

function Challenges({ level, world, p, close }: { level: Level; world: World; p: Progress; close: () => void }) {
  const navigate = useNavigate();
  const locked = level._id > p.level;
  const { data, status } = useResource<Challenge[]>(locked ? '' : 'levels/' + level._id + '/challenges');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const next = data?.find(t => !t.completed && !t.locked);
  async function begin(id: number) {
    setBusy(true);
    try {
      const { data: quest } = await api.post<Quest>('/campaign/start', { id }, { timeout: 10000 });
      navigate('/workout', { state: { quest } });
    } catch (err) { setBusy(false); setError(getApiErrorMessage(err)); }
  }
  return (
    <Sheet close={close} title={level.title}>
      <p className="journey-kicker text-lime">{world.title} · Level {pad(level._id)}</p>
      <h2 className="sport text-4xl">{level.title}</h2>
      {locked ? <p>Finish all five challenges in level {level._id - 1} to unlock this level.</p> : <>
        <p className="text-sm text-ink-secondary">{level.intro}</p>
        {!data ? status : <>
          <p className="text-sm font-bold">{data.filter(t => t.completed).length}/5 cleared · +{level.xp} XP for this level</p>
          {level.boss && <div className="flex items-center gap-3 text-sm">
            <img width="56" src={world.image} alt=""/>{world.reward} · +{world.xp} XP for this world
            {level._id === 50 && ' · +500 XP and Ultimate Champion title'}
          </div>}
          <ol className="space-y-2">
            {data.map(t => (
              <li className={'trial ' + (t === next ? 'active' : '')} key={t._id}>
                {t.completed ? <Check className="text-lime"/> : t.locked ? <Lock/> : <Swords/>}
                <div className="grow">
                  <b>{t.boss && 'Boss · '}{t.title}</b>
                  <p className="mt-1 text-xs leading-relaxed">{t.story}</p>
                  <p className="mt-1 font-semibold text-xs">
                    {t.completed ? 'Completed' : t.locked ? 'Locked' : 'Next'} · +{t.xp} XP
                    {t.target != null && !t.locked && ' · ' + (t === next ? p.credit + '/' : '') + t.target + ' reps'}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          {next && <>
            <p className="text-sm text-ink-secondary">
              {p.calibration
                ? 'First, try up to 3 comfortable camera reps. End early whenever needed. Calibration sets your starting goal and earns no challenge credit.'
                : 'All five challenges can be played today. Saved sets add up for this challenge. After the boss, the next level opens at midnight IST.'}
            </p>
            <p className="text-xs text-ink-secondary">Stop for pain or fatigue. Rest never resets progress. Online verification uses movement angles and timing, never video.</p>
            {p.restUntil ? <Rest until={p.restUntil}/> :
              <button className="action w-full trial-start" disabled={busy} onClick={() => begin(p.calibration ? 0 : next._id)}>
                <Camera size={18}/>{busy ? 'Preparing…' : p.calibration ? 'Start calibration' :
                  'Start challenge · ' + (next.target! - p.credit) + ' reps left'}
              </button>}
            {error && <p role="alert">{error}</p>}
          </>}
        </>}
      </>}
    </Sheet>
  );
}

function Rest({ until }: { until: string }) {
  return <p className="flex items-center gap-2 text-sm text-lime"><Moon size={17}/>Recovery · Next session {new Date(until).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric',
  })} at 12:00 AM IST</p>;
}

function Trail({ world, p, open, data }: {
  world: World; p: Progress; open: (l: Level) => void; data: Level[];
}) {
  const points = [50, ...data.map(l => l.x), 50];
  const y = [0, 72, 202, 332, 462, 592, 680];
  return (
    <div className="trail">
      <svg viewBox="0 0 100 680" preserveAspectRatio="none" className="trail-line" aria-hidden>
        {points.slice(1).map((x, i) => {
          const mid = (y[i] + y[i+1]) / 2;
          const path = 'M' + points[i] + ' ' + y[i] + ' C' + points[i] + ' ' + mid + ' ' + x + ' ' + mid + ' ' + x + ' ' + y[i+1];
          return <g key={i} className={p.done >= ((world._id-1)*5 + i)*5 ? 'lit' : ''}>
            <path d={path}/><path d={path} className="stitches"/>
          </g>;
        })}
      </svg>
      {data.map((level, i) => {
        const completed = level._id * 5 <= p.done;
        const active = level._id === p.level && !completed;
        const label = active && p.restUntil ? 'Opens at midnight IST' : active ? 'Current level' : completed ? 'Cleared' : 'Locked';
        const Icon = completed ? Check : active ? (p.restUntil ? Moon : Swords) : Lock;
        return (
          <button key={level._id} id={'level-' + level._id}
            className={'waypoint ' + (active ? 'active' : completed ? 'cleared' : 'locked') +
              (level.boss ? ' boss' : '') + (level.x > 50 ? ' west' : '')}
            style={{ top: y[i+1], left: level.x + '%' }} onClick={() => open(level)}>
            <span className="orb">
              {level.boss ? <img src={world.image} alt={world.boss}/> : <span className="sport">{pad(level._id)}</span>}
              <span className="marker"><Icon size={15}/></span>
            </span>
            <span className="way-label">
              <span className="journey-kicker">{level.boss ? 'Boss ' + pad(level._id) + ' · ' : ''}{label}</span>
              <strong>{level.title}</strong>
              {active && !p.restUntil && <small>{p.calibration ? 'Calibrate to start' : 'Challenge ' + (p.done % 5 + 1) + ' / 5'}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Reserve the exact path height even while unloaded, so scrolling never jumps.
// Off-screen regions retain metadata but unmount interactive nodes and art.
function Region({ world, p, open, focus }: {
  world: World; p: Progress; open: (l: Level) => void; focus: (id: number) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  // Retain a visited world's five lightweight records while the map is open.
  // Only visible regions mount the illustrated path and interactive nodes.
  const { data, status } = useResource<Level[]>('chapters/' + world._id + '/levels', visible);
  const Icon = symbols[world._id-1];
  useEffect(() => {
    const section = ref.current!;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '-72px 0px -20px',
    });
    // Track the viewport centre even on landscape phones shorter than half a world.
    let centre: IntersectionObserver;
    function observeCentre() {
      centre?.disconnect();
      centre = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) focus(world._id);
      }, { rootMargin: '-' + Math.floor(innerHeight * .46) + 'px 0px' });
      centre.observe(section);
    }
    observer.observe(section);
    observeCentre();
    window.addEventListener('resize', observeCentre);
    return () => {
      window.removeEventListener('resize', observeCentre);
      observer.disconnect();
      centre.disconnect();
    };
  }, [world._id, focus]);
  return (
    <section ref={ref} id={'world-' + world._id} className="journey-world" style={theme(world)}>
      <header>
        <Icon size={36} strokeWidth={1.5}/>
        <div>
          <p className="journey-kicker">World {pad(world._id)} · {world.environment}</p>
          <h2 className="sport">{world.title}</h2>
          <p className="text-sm text-ink-secondary">{world.intro}</p>
        </div>
      </header>
      {visible && <>
        <Scenery world={world._id}/>
        {data ? <Trail world={world} p={p} open={open} data={data}/> :
          <div className="trail grid place-items-center">{status}</div>}
      </>}
    </section>
  );
}

function Scenery({ world }: { world: number }) {
  const Decor = [Trees, Flag, Flame, Sun, Snowflake, Castle, Mountain, Castle, Swords, Crown][world-1];
  return (
    <div className="journey-scene" aria-hidden>
      <svg viewBox="0 0 800 680" preserveAspectRatio="none">
        <circle cx="660" cy="105" r="64" fill="currentColor" opacity=".12"/>
        <path fill="currentColor" opacity=".08" d={world === 4
          ? 'M0 214 Q80 145 260 272 T800 230 V680 H0Z'
          : 'M0 240L86 116 169 221 215 195 372 309 464 275 589 123 620 170 692 86 800 228V680H0Z'}/>
        <path fill="#080c0c" opacity=".5" d="M0 370L88 238 142 302 234 275 350 395 470 305 550 347 737 220 800 298V680H0Z"/>
        <path fill="currentColor" opacity=".06" d="M0 403 Q208 610 390 498 T800 445 V680H0Z"/>
      </svg>
      {[0,1,2,3].map(i => <Decor key={i} size={i%2 ? 76 : 54} strokeWidth={1.15}/>)}
    </div>
  );
}

export function CampaignPage() {
  const day = useIndiaDay();
  const { data, status } = useResource<JourneyMap>('map?day=' + day);
  return data ? <MapView key={day} map={data}/> : status;
}

function MapView({ map }: { map: JourneyMap }) {
  const [p, update] = useState(map.progress);
  const [world, focus] = useState(p.world);
  const [selected, open] = useState<Level>();
  const location = useLocation();
  const [rewards, showRewards] = useState(location.state?.rewards === true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const [outcome, reveal] = useState<Outcome | undefined>(location.state?.outcome);
  const chapters = map.chapters;
  useEffect(() => {
    if (location.state?.outcome || location.state?.rewards) navigate('/campaign', { replace: true, state: null });
  }, [location.state, navigate]);
  useEffect(() => {
    if (p.world > 1) document.getElementById('world-' + p.world)?.scrollIntoView({ behavior: 'instant' });
  }, [p.world]);
  async function claim(reward: number) {
    setBusy(true);
    try {
      const { data } = await api.post<Progress>('/campaign/claim', { reward }, { timeout: 10000 });
      update(data);
      setError('');
    } catch (err) { setError(getApiErrorMessage(err)); }
    finally { setBusy(false); }
  }
  function preview(target: World | undefined, prev: boolean) {
    if (!target) return <span className="text-ink-muted">{prev ? 'Start' : 'Finish'}</span>;
    return <button onClick={() => scroll('world-' + target._id)} style={theme(target)}>
      {prev && <ArrowUp size={15}/>}<span>{pad(target._id)} · {target.title}</span>{!prev && <ArrowDown size={15}/>}
    </button>;
  }
  function returnToPlayer() {
    const current = document.getElementById('level-' + p.level);
    if (current) return scroll(current.id, true);
    const region = document.getElementById('world-' + p.world);
    if (!region) return;
    const header = region.querySelector('header')!;
    const top = header.getBoundingClientRect().bottom + window.scrollY;
    window.scrollTo({ top: top + 72 + ((p.level - 1) % 5) * 130 - innerHeight / 2,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const victory = outcome?.finished && outcome.done % 25 === 0;
  return (
    <div className="journey">
      <header className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="journey-kicker text-lime">Campaign · {p.claimed.includes(11) ? 'Ultimate Champion' : p.xp + ' XP'}</p>
          <h1 className="sport text-3xl sm:text-5xl">The Rise of a Warrior</h1>
        </div>
        <button className="action secondary" onClick={() => showRewards(true)} aria-label="Campaign rewards">
          <Gift size={18}/><span className="hidden sm:inline">Rewards</span>
          {p.unlocked.length > p.claimed.length && <span className="text-lime">{p.unlocked.length - p.claimed.length}</span>}
        </button>
      </header>
      <div className="flex justify-between text-xs font-semibold mb-2">
        <span>{Math.floor(p.done/5)} / 50 levels</span><span>{p.done} / 250 challenges</span>
      </div>
      <progress max={250} value={p.done} className="w-full h-1 accent-lime block mb-3" aria-label="Campaign progress"/>
      {p.restUntil && p.done < 250 && <Rest until={p.restUntil}/>}
      <nav className="journey-nav" aria-label="World previews">
        {preview(chapters[world-2], true)}
        <button onClick={returnToPlayer}>
          <Crosshair size={17}/> Lv {pad(p.level)}
        </button>
        {preview(chapters[world], false)}
      </nav>
      {chapters.map(c => <Region key={c._id} world={c} p={p} open={open} focus={focus}/>)}
      <p className="text-center py-6 sport text-2xl">{p.done === 250 ? 'Ultimate Champion' : 'The crown awaits'}</p>
      {selected && <Challenges level={selected} world={chapters[selected.chapter-1]} p={p} close={() => open(undefined)}/>}
      {outcome && <Sheet title="Session result" close={() => reveal(undefined)}>
        <div className="journey-reveal">
          {victory && <img src={chapters[outcome.done/25 - 1].image} width={110} alt="Defeated boss"/>}
          <p className="journey-kicker text-lime">{outcome.calibration ? 'Baseline saved' : 'Verified session · +' + outcome.xp + ' campaign XP'}</p>
          <h2 className="sport text-4xl my-3">{outcome.calibration ? 'Ready for the journey' :
            !outcome.finished ? outcome.credit + ' reps banked' : outcome.done === 250 ? 'Campaign complete' :
            victory ? 'World ' + pad(outcome.done/25) + ' cleared' :
            outcome.done % 5 === 0 ? 'Level cleared' : 'Challenge complete'}</h2>
          {victory && <p>{chapters[outcome.done/25-1].boss} defeated. New profile avatar unlocked and equipped!</p>}
          {p.restUntil && p.done < 250 && <Rest until={p.restUntil}/>}
        </div>
        <button className="action" onClick={() => { reveal(undefined); if (victory) showRewards(true); }}>
          {victory ? 'View rewards' : 'Back to journey'}
        </button>
      </Sheet>}
      {rewards && <Sheet title="Rewards" close={() => showRewards(false)}>
        <h2 className="sport text-4xl">Rewards · {p.xp} XP</h2>
        <p className="text-sm text-ink-secondary">Each chapter boss becomes your profile avatar when you defeat them. Switch avatars here or remove one to show your initial.</p>
        {p.unlocked.map(id => <div className="flex items-center gap-2 text-sm" key={id}>
          {id === 11 ? <Crown/> : <img src={chapters[id-1].image} alt="" width="48"/>}
          <b className="grow">{p.portrait===id && <span className="block eyeline text-lime">Equipped</span>}{id === 11 ? 'Ultimate Champion' : chapters[id-1].reward}</b>
          <button className="action secondary" disabled={busy || (id === 11 && p.claimed.includes(id))}
            onClick={() => claim(p.portrait === id ? 0 : id)}>
            {p.portrait === id ? 'Remove' : !p.claimed.includes(id) ? 'Claim' : id === 11 ? 'Claimed' : 'Equip'}
          </button>
        </div>)}
        {p.done < 250 && <p className="text-lime text-sm">Next · {chapters[p.world-1].reward} at level {p.world * 5}</p>}
        {error && <p role="alert">{error}</p>}
      </Sheet>}
    </div>
  );
}
