import { useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { Button } from '../ui/Button';

type Result = {
  reps: number;
  date: string;
  duration: string;
  xp: number;
  best: string;
  badges: string[];
};

// Only the workout summary is exported. No camera pixels or account data.
async function makeCard(result: Result) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const logo = new Image();
  logo.src = '/pushup-tab-v2.png';
  await Promise.allSettled([logo.decode(), document.fonts.load('800 120px Sport')]);
  const lime = '#c6ff3d',
    white = '#f5f7f2',
    grey = '#bec8be';
  const bg = ctx.createLinearGradient(0, 0, 900, 1200);
  bg.addColorStop(0, '#293b1a');
  bg.addColorStop(0.55, '#101710');
  bg.addColorStop(1, '#080c0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = '#c6ff3d20';
  ctx.lineWidth = 2;
  for (let i = 0; i < 13; i++) {
    ctx.beginPath();
    ctx.arc(1090, 320, 135 + i * 23, 0, 2 * Math.PI);
    ctx.stroke();
  }
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    color: string,
    max = 936,
    display = false,
  ) => {
    ctx.fillStyle = color;
    ctx.font = display ? '800 ' + size + 'px Sport, sans-serif' : 'bold ' + size + 'px sans-serif';
    ctx.fillText(value, x, y, max);
  };
  if (logo.naturalWidth) ctx.drawImage(logo, 72, 64, 78, 78);
  text('REP-CLASH', logo.naturalWidth ? 166 : 72, 126, 64, white, 420, true);
  ctx.textAlign = 'right';
  text(result.date.toUpperCase(), 1008, 116, 30, grey, 380);
  ctx.textAlign = 'left';
  text(String(result.reps), 62, 528, 425, lime, 900, true);
  text('VALID PUSH-UPS', 72, 630, 86, white, 900, true);
  text(result.best, 72, 712, 42, lime);
  ctx.fillStyle = lime;
  ctx.fillRect(0, 785, 1080, 180);
  text(result.duration + '  /  +' + result.xp + ' XP', 72, 906, 98, '#0b110b', 936, true);
  function line(title: string, names: string[], y: number) {
    text(title + '   /   ' + names.length, 72, y, 28, grey);
    const label =
      names.slice(0, 2).join('  ·  ') +
      (names.length > 2 ? '   +' + (names.length - 2) + ' more' : '');
    text(label || '—', 72, y + 62, 48, white);
  }
  line('BADGES EARNED', result.badges, 1100);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/png'),
  );
  return new File([blob], 'rep-clash-' + result.reps + '-reps.png', { type: 'image/png' });
}

export function ShareResult({ result }: { result: Result }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function share(download: boolean) {
    setBusy(true);
    setMessage('');
    try {
      const file = await makeCard(result);
      if (!download && navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'REP-CLASH · ' + result.reps + ' push-ups' });
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setMessage('Result card downloaded.');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setMessage('Could not share. Try downloading the card.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="flex gap-2">
        <Button variant="secondary" fullWidth disabled={busy} onClick={() => share(false)}>
          <Share2 size={17} />
          {busy ? 'Preparing…' : 'Share result'}
        </Button>
        <Button
          variant="secondary"
          className="shrink-0"
          aria-label="Download result card"
          disabled={busy}
          onClick={() => share(true)}
        >
          <Download size={17} />
        </Button>
      </div>
      {message && (
        <p className="text-xs text-ink-secondary text-center mt-2" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
