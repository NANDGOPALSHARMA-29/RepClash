import { dateKey, DAY, INDIA_ZONE } from './indiaTime';
export function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatRpm(reps: number, durationSeconds: number): string {
  if (durationSeconds <= 0) return '0.0';
  return ((reps / durationSeconds) * 60).toFixed(1);
}

export function formatSessionDate(isoDate: string): string {
  const date = new Date(isoDate);
  const now = Date.now();
  const key = dateKey(+date);
  const isToday = key === dateKey(now);
  const isYesterday = key === dateKey(now - DAY);
  const time =
    date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: INDIA_ZONE,
      hour12: true,
    }) + ' IST';

  if (isToday) return `Today, ${time}`;
  if (isYesterday) return `Yesterday, ${time}`;

  const day = date.toLocaleDateString('en-IN', {
    timeZone: INDIA_ZONE,
    month: 'short',
    day: 'numeric',
  });
  return `${day}, ${time}`;
}

export function formatDayKey(isoDate: string): string {
  return dateKey(Date.parse(isoDate));
}
