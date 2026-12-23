import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { api } from '../lib/api';
import { CameraCycles } from '../lib/campaign';
import { PushUpDetector } from '../lib/pushUpDetector';
import { usePoseCamera } from './usePoseCamera';
import type { BattleStats } from '../lib/playerProgress';

export type Fighter = {
  name: string;
  portrait?: string;
  rank?: number;
  xp: number;
  streak: number;
  stats: BattleStats;
  ready: boolean;
  again: boolean;
  score: number;
  away: number;
  seq: number;
};
type State = {
  phase:
    | 'connecting'
    | 'waiting'
    | 'timeout'
    | 'creating'
    | 'prepare'
    | 'countdown'
    | 'live'
    | 'saving'
    | 'result'
    | 'cancelled'
    | 'closed';
  now: number;
  message?: string;
  id?: string;
  players?: Fighter[];
  start?: number;
  end?: number;
  until?: number;
  search?: string;
  finished?: number;
  xp?: number[];
  winner?: number;
  reason?: string;
};

export function useCombat() {
  const socket = useRef<Socket | null>(null);
  const [state, setState] = useState<State>({ phase: 'connecting', now: 0 });
  const [seat, setSeat] = useState(0);
  const [now, setNow] = useState(0);
  const [connection, setConnection] = useState('');
  const [feedback, setFeedback] = useState('Hold a straight plank in side view');
  const [closed, setClosed] = useState('');
  const [detector] = useState(() => new PushUpDetector());
  const [initialProof] = useState(() => new CameraCycles());
  const run = useRef({
    id: '',
    start: 0,
    end: 0,
    offset: 0,
    seq: 0,
    active: false,
    ready: false,
    lastFrame: 0,
    detector,
    proof: initialProof,
  });
  const terminal = !!closed || state.phase === 'timeout' || state.phase === 'cancelled';
  const { videoRef, canvasRef, startCamera, stopCamera, error, status } = usePoseCamera({
    paused: state.phase === 'result' || state.phase === 'saving',
    onInterrupted() {
      socket.current?.disconnect();
    },
    onLandmarks(points, time) {
      const r = run.current,
        s = socket.current;
      r.lastFrame = performance.now();
      if (feedback === 'Waiting for camera frames…')
        setFeedback('Hold a straight plank in side view');
      const elapsed = Math.floor(time + r.offset - r.start);
      if (
        !s?.connected ||
        !r.active ||
        elapsed < 0 ||
        elapsed >= r.end - r.start ||
        document.hidden
      )
        return;
      const frame = r.detector.update(points, time);
      r.proof.observe(frame, elapsed);
      setFeedback(frame.rejectionReason ?? frame.message);
      const cycle = r.proof.cycles.pop();
      if (cycle && frame.state === 'COMPLETED_UP') {
        s.emit('combat:rep', {
          id: r.id,
          type: 'push-up',
          seq: ++r.seq,
          at: r.start + cycle[2][0],
          cycle,
        });
      }
    },
  });
  useEffect(() => {
    const task = setTimeout(() => void startCamera(), 0);
    return () => clearTimeout(task);
  }, [startCamera]);
  useEffect(() => {
    if (terminal) stopCamera();
  }, [terminal, stopCamera]);
  useEffect(() => {
    if (status !== 'ready' || terminal) return;
    const r = run.current;
    r.lastFrame = performance.now();
    const url = new URL(api.defaults.baseURL!, location.href);
    const s = io(url.origin, {
      path: url.pathname.replace(/\/$/, '') + '/socket.io',
      transports: ['websocket'],
      withCredentials: true,
      autoConnect: false,
      reconnectionAttempts: 7,
      reconnectionDelay: 400,
      reconnectionDelayMax: 1200,
      timeout: 6000,
    });
    socket.current = s;
    let search: string | undefined;
    let handoff: string | undefined;
    s.on('combat:handoff', (key: string) => {
      handoff = key;
    });
    let position = 0;
    let done = false,
      phase = '',
      joined = false,
      best = Infinity;
    function fail(message: string) {
      done = true;
      r.active = false;
      s.disconnect();
      setState({ phase: 'cancelled', now: 0, message });
    }
    function sync() {
      const sent = performance.now();
      s.timeout(3000).emit('combat:clock', (err: Error | null, server: number) => {
        if (done || !s.connected) return;
        if (err) {
          if (!joined) fail('Could not sync the match clock.');
          return;
        }
        const received = performance.now();
        if (received - sent < best && (!joined || phase !== 'live')) {
          best = received - sent;
          r.offset = server - (sent + received) / 2;
        }
        if (!joined) {
          joined = true;
          s.emit('combat:join');
          sync();
        }
      });
    }
    s.on('connect', () => {
      joined = false;
      best = Infinity;
      sync();
    });
    s.io.on('reconnect_failed', () => fail('Connection lost. Check your network and retry.'));
    s.on('connect_error', (e) => {
      if (!s.active) fail(e.message);
      else setConnection('Trying to connect…');
    });
    s.on('disconnect', (reason) => {
      r.active = false;
      if (done) return;
      if (phase === 'result') {
        setClosed('Opponent unavailable');
        return;
      }
      if (reason === 'io server disconnect') {
        fail('Connection closed. Retry.');
        return;
      }
      setConnection('Reconnecting… Scores pause on this device.');
      s.auth = { resume: !!r.id, search, handoff };
    });
    s.on('combat:seat', (index: number) => {
      position = index;
      setSeat(index);
    });
    s.on('combat:rejected', () => setFeedback('Rep unverified · check form and connection'));
    s.on('combat:state', (next: State) => {
      if (done) return;
      if (next.phase === 'timeout' || next.phase === 'cancelled') done = true;
      if (next.phase === 'result') r.lastFrame = performance.now();
      if (next.phase === 'creating') r.lastFrame = performance.now();
      if (next.phase === 'closed') {
        done = true;
        setClosed(next.message || 'Rematch closed');
        return;
      }
      if (!r.active || r.id !== next.id) {
        r.detector.reset();
        r.proof = new CameraCycles();
        if (r.id !== next.id) r.seq = 0;
      }
      r.seq = Math.max(r.seq, next.players?.[position]?.seq ?? 0);
      search = next.search;
      phase = next.phase;
      r.ready = next.players?.[position]?.ready ?? false;
      r.id = next.id || '';
      r.start = next.start || 0;
      r.end = next.end || 0;
      r.active = phase === 'countdown' || phase === 'live';
      setNow(performance.now() + r.offset);
      setConnection('');
      setState(next);
      if (document.hidden && (r.active || r.ready)) visibility();
    });
    function visibility() {
      if (done || phase === 'saving') return;
      if (phase === 'result') {
        if (document.hidden) {
          setClosed('Rematch closed');
          s.disconnect();
        }
        return;
      }
      // Keep the original server queue slot across tab switches. A suspended
      // transport can resume the same search, but cannot extend its deadline.
      const ready = phase === 'prepare' && r.ready;
      if (phase === 'waiting' || (phase === 'prepare' && !ready) || phase === 'creating') {
        if (!document.hidden) {
          r.lastFrame = performance.now();
          setNow(r.lastFrame + r.offset);
        }
        return;
      }
      if (document.hidden) {
        s.disconnect();
        r.active = false;
        s.auth = { resume: !!r.id, handoff };
      } else {
        r.lastFrame = performance.now();
        s.connect();
      }
    }
    document.addEventListener('visibilitychange', visibility);
    visibility();
    let lastTick = -1;
    const tick = setInterval(() => {
      if (done) return;
      const tickNow = performance.now() + r.offset;
      const second = Math.floor(tickNow / (phase === 'countdown' ? 50 : 250));
      if (lastTick !== second) setNow(tickNow);
      lastTick = second;
      if (
        !document.hidden &&
        phase !== 'result' &&
        phase !== 'saving' &&
        performance.now() - r.lastFrame > 5000
      )
        fail('Camera feed stalled. Retry to reconnect.');
    }, 50);
    return () => {
      done = true;
      clearInterval(tick);
      document.removeEventListener('visibilitychange', visibility);
      s.io.off('reconnect_failed');
      s.removeAllListeners();
      s.disconnect();
      r.active = false;
    };
  }, [status, terminal]);
  function act(event: 'ready' | 'rematch' | 'decline') {
    if (document.hidden || status !== 'ready' || !socket.current?.connected) return;
    if (event === 'ready') {
      if (performance.now() - run.current.lastFrame > 2000) {
        setFeedback('Waiting for camera frames…');
        return;
      }
      run.current.ready = true;
    }
    socket.current.emit('combat:' + event, { id: state.id });
  }
  return {
    state,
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
  };
}
