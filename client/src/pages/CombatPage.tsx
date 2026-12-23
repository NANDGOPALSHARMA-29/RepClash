import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Radio, Trophy, ShieldCheck } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { AvatarFace } from '../components/ui/AvatarFace';
import { useCombat, type Fighter } from '../hooks/useCombat';
import { levelProgress } from '../lib/playerProgress';

export default function CombatPage() {
  const [attempt, setAttempt] = useState(0);
  return <Battle key={attempt} retry={() => setAttempt((n) => n + 1)} />;
}

function Side({
  player,
  me,
  details,
  lead,
}: {
  player: Fighter;
  me: boolean;
  details: boolean;
  lead: boolean;
}) {
  const reduced = useReducedMotion();
  return (
    <div className="min-w-0 space-y-1">
      <div
        className={
          'mx-auto grid place-items-center rounded-full bg-surface-raised border-2 sport text-2xl ' +
          (details ? 'size-16 ' : 'size-10 ') +
          (me ? 'border-lime' : 'border-rival')
        }
      >
        <AvatarFace {...player} />
      </div>
      <p className="truncate font-semibold text-sm">{player.name}</p>
      {details ? (
        <div className="text-xs space-y-1 text-ink-secondary">
          <p>
            Level {levelProgress(player.xp).level} · {player.streak}d streak
          </p>
          <p>{player.rank ? 'Last league #' + player.rank : 'Unranked'}</p>
          <p>
            {player.stats.wins}W · {player.stats.losses}L · {player.stats.draws}D
          </p>
          <strong className={player.ready ? 'text-lime' : ''}>
            {player.ready ? 'Ready' : 'Preparing'}
          </strong>
        </div>
      ) : (
        <motion.div
          key={player.score}
          initial={reduced || !player.score ? false : { scale: 1.18 }}
          animate={{ scale: 1 }}
          className={'sport text-6xl ' + (me ? 'text-lime' : 'text-rival')}
        >
          {String(player.score).padStart(2, '0')}
        </motion.div>
      )}
      {!details && (
        <div className="eyeline flex justify-center items-center gap-1">
          {lead && <Trophy size={13} className="text-gold" />}
          {me ? 'You' : 'Rival'}
        </div>
      )}
    </div>
  );
}

function Battle({ retry }: { retry: () => void }) {
  const {
    state: s,
    seat,
    now,
    feedback,
    connection,
    videoRef,
    canvasRef,
    error,
    status,
    closed,
    act,
  } = useCombat();
  const reduced = useReducedMotion();
  const audio = useRef<AudioContext | null>(null);
  const [confirm, setConfirm] = useState(false);
  const me = s.players?.[seat],
    other = s.players?.[1 - seat];
  const pre = s.phase === 'prepare',
    result = s.phase === 'result',
    live = s.phase === 'live' || s.phase === 'countdown';
  const done = !!error || s.phase === 'timeout' || s.phase === 'cancelled';
  const left = Math.max(0, Math.ceil(((s.until ?? 0) - now) / 1000));
  const seconds = Math.max(0, Math.ceil(((s.end ?? 0) - now) / 1000));
  const countdown =
    live && s.start && now < s.start + 620 ? Math.max(0, Math.ceil((s.start - now) / 1000)) : null;
  const won = result && s.winner === seat,
    draw = result && s.winner === -1;
  const score = me?.score ?? 0;
  const cue =
    countdown !== null ? 'count' + countdown : live && score ? 'rep' + score : result ? 'end' : '';
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  useEffect(() => {
    if (!cue) return;
    if (!reduced) navigator.vibrate?.(cue === 'count0' ? 90 : 25);
    const ctx = audio.current;
    if (ctx?.state === 'running') {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = cue === 'count0' || won ? 880 : cue.startsWith('rep') ? 650 : 440;
      gain.gain.value = 0.045;
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.13);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    }
    if (won && !reduced)
      void import('canvas-confetti').then(({ default: fire }) =>
        fire({
          particleCount: 60,
          spread: 65,
          colors: ['#C6FF3D', '#F4F6F1'],
          disableForReducedMotion: true,
        }),
      );
  }, [cue, reduced, won]);
  function ready() {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    } catch {
      /* Optional audio */
    }
    act('ready');
  }
  return (
    <div className="max-w-lg mx-auto text-center space-y-3 pb-8">
      <div className="flex gap-2 justify-center items-center eyeline text-lime">
        <Radio size={16} /> Live combat
      </div>
      {done ? (
        <Card className="space-y-4">
          <h1 className="sport text-4xl">
            {error
              ? 'Camera unavailable'
              : s.phase === 'timeout'
                ? 'No opponent found'
                : 'Match cancelled'}
          </h1>
          <p role="alert">{error || s.message}</p>
          <button className="action w-full" onClick={retry}>
            Try again
          </button>
        </Card>
      ) : (
        <motion.section
          key={s.phase}
          initial={reduced ? false : { opacity: 0.6, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          {connection && (
            <p role="alert" className="text-status-warn">
              {connection}
            </p>
          )}
          {s.phase === 'connecting' && (
            <h1 role="status" className="section-title">
              {status === 'ready'
                ? 'Connecting to Arena…'
                : status === 'requesting'
                  ? 'Allow camera access'
                  : 'Preparing pose detector…'}
            </h1>
          )}
          {s.phase === 'waiting' && (
            <div className="space-y-3">
              <h1 className="sport text-3xl">Finding your opponent</h1>
              <div
                role="timer"
                className="relative grid place-items-center size-24 mx-auto sport text-5xl text-lime"
              >
                <span className="absolute inset-0 rounded-full border-2 border-line border-t-lime motion-safe:animate-spin" />
                {left}
              </div>
              <p role="status" className="text-sm text-ink-secondary">
                Camera ready · Searching for a player
              </p>
            </div>
          )}
          {s.phase === 'creating' && <p>Securing battle room…</p>}
          {pre && <h1 className="sport text-4xl">Opponent found!</h1>}
          {result && (
            <div>
              <h1 className={'sport text-5xl ' + (won ? 'text-lime' : draw ? '' : 'text-rival')}>
                {won ? 'Victory!' : draw ? "It's a draw!" : 'Defeat!'}
              </h1>
              <p className="text-sm">
                {s.reason === 'forfeit'
                  ? 'Decided by disconnect forfeit'
                  : won
                    ? 'You dominated the battle.'
                    : draw
                      ? 'Both warriors stood equal.'
                      : 'Train harder. Come back stronger.'}
              </p>
            </div>
          )}
          {me && other && s.phase !== 'creating' && (
            <Card padding="sm">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <Side player={me} me details={pre} lead={!pre && score > other.score} />
                <span className="sport text-xl text-ink-secondary">VS</span>
                <Side player={other} me={false} details={pre} lead={!pre && other.score > score} />
              </div>
              {!pre && (
                <div className="mt-3 rounded-full overflow-hidden h-1 bg-rival">
                  <motion.div
                    className="bg-lime h-full"
                    initial={false}
                    animate={{
                      width:
                        (score + other.score ? (100 * score) / (score + other.score) : 50) + '%',
                    }}
                    transition={{ duration: reduced ? 0 : 0.2 }}
                  />
                </div>
              )}
            </Card>
          )}
          {pre && (
            <button
              disabled={me?.ready || !!connection}
              className="action w-full disabled:opacity-60"
              onClick={ready}
            >
              {me?.ready ? 'Waiting for opponent' : "I'm ready"} · {left}s
            </button>
          )}
          {live && (
            <div
              role="timer"
              className={'sport text-3xl ' + (seconds <= 5 ? 'text-status-warn' : '')}
            >
              {seconds ? '00:' + String(seconds).padStart(2, '0') + ' remaining' : 'Time up'}
            </div>
          )}
          {live && !!other?.away && (
            <p className="text-status-warn">
              Opponent disconnected · {Math.max(0, Math.ceil((other.away - now) / 1000))}s to return
            </p>
          )}
          {s.phase === 'saving' && <p role="status">Saving verified scores…</p>}
          {result && me && (
            <div className="space-y-3">
              <p className="text-ink-secondary text-sm">
                {new Date(s.finished!).toLocaleString()} ·{' '}
                {Math.round((s.finished! - s.start!) / 1000)}s
              </p>
              <p>
                <b className="text-lime">+{s.xp?.[seat]} XP</b> · {me.stats.wins} wins ·{' '}
                {me.stats.losses} losses · {me.stats.draws} draws
              </p>
              {closed ? (
                <p>{closed}</p>
              ) : (
                <>
                  <button
                    className="action w-full"
                    disabled={me.again || !left}
                    onClick={() => act('rematch')}
                  >
                    {me.again ? 'Waiting for rival' : other?.again ? 'Accept rematch' : 'Rematch'} ·{' '}
                    {left}s
                  </button>
                  <button className="text-sm py-2" onClick={() => act('decline')}>
                    Decline · Camera on standby
                  </button>
                </>
              )}
              <button className="action secondary w-full" onClick={retry}>
                Play again
              </button>
            </div>
          )}
        </motion.section>
      )}
      <div
        hidden={done || result || s.phase === 'saving'}
        className="relative rounded-2xl overflow-hidden border border-line bg-black"
      >
        <video
          ref={videoRef}
          muted
          autoPlay
          playsInline
          className="w-full h-[31svh] object-contain -scale-x-100"
        />
        <canvas ref={canvasRef} className="absolute inset-0 size-full object-contain" />
      </div>
      {!done && !result && (
        <p className="flex items-center justify-center gap-2 text-sm text-lime">
          <ShieldCheck size={16} />
          {live || (pre && feedback === 'Waiting for camera frames…')
            ? feedback
            : 'Side view · Video stays on this device'}
        </p>
      )}
      {countdown !== null && !connection && !done && (
        <div className="fixed inset-0 z-50 bg-canvas/95 grid place-items-center">
          <motion.b
            key={countdown}
            initial={reduced ? false : { scale: 0.7 }}
            animate={{ scale: 1 }}
            className="sport text-8xl text-lime"
          >
            {countdown || 'Fight!'}
          </motion.b>
        </div>
      )}
      {live && !done && !confirm ? (
        <button className="action secondary w-full" onClick={() => setConfirm(true)}>
          Leave battle
        </button>
      ) : (
        <>
          {live && !done && (
            <button className="action w-full" onClick={() => setConfirm(false)}>
              Stay in battle
            </button>
          )}
          <Link className="action secondary w-full" to="/clash" replace>
            {live && !done
              ? 'Leave · risk forfeit'
              : done || result
                ? 'Back to Arena'
                : pre
                  ? 'Cancel battle'
                  : 'Cancel matchmaking'}
          </Link>
        </>
      )}
    </div>
  );
}
