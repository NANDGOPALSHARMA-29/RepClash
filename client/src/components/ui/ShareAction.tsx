import { Share2 } from 'lucide-react';
import { useState } from 'react';

export function ShareAction({
  label = 'Share',
  text,
  path,
}: {
  label?: string;
  text: string;
  path: string;
}) {
  const [message, setMessage] = useState('');
  async function send() {
    const url = new URL(path, window.location.origin).href;
    setMessage('');
    try {
      if (navigator.share) await navigator.share({ title: 'REP-CLASH', text, url });
      else {
        await navigator.clipboard.writeText(text + ' ' + url);
        setMessage('Copied');
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError'))
        setMessage('Sharing unavailable');
    }
  }
  return (
    <button
      className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold hover:text-lime"
      onClick={send}
      aria-label={label}
    >
      <Share2 size={16} />
      <span aria-live="polite">{message || label}</span>
    </button>
  );
}
