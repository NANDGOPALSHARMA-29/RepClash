import { useEffect, useState } from 'react';

export function SeasonClock({ end }: { end: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const minutes = Math.ceil((Date.parse(end) - now) / 60000);
  const hours = Math.floor(minutes / 60);
  return (
    <time dateTime={end}>
      {minutes <= 0
        ? 'Season ended'
        : hours >= 24
          ? Math.floor(hours / 24) + 'd ' + (hours % 24) + 'h left'
          : hours + 'h ' + (minutes % 60) + 'm left'}
    </time>
  );
}
