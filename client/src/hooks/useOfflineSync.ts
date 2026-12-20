import { useCallback, useEffect, useState } from 'react';
import { getPendingSyncCount, syncPendingWorkouts } from '../lib/syncManager';

export function useOfflineSync(userId?: string) {
  const [online, setOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPending] = useState(0);
  const [result, setResult] = useState('');
  const triggerSync = useCallback(async () => {
    if (!userId) return;
    setSyncing(true);
    try {
      const { synced, remaining } = await syncPendingWorkouts(userId);
      setPending(remaining);
      setResult(remaining ? 'Sync failed' : synced ? 'Sync completed' : '');
      if (synced) window.dispatchEvent(new Event('workouts-synced'));
    } catch {
      setResult('Sync failed');
    } finally {
      setSyncing(false);
    }
  }, [userId]);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    async function refresh(event?: Event) {
      const count = await getPendingSyncCount(userId!);
      if (!active) return;
      setPending(count);
      setOnline(navigator.onLine);
      setResult('');
      if (count && navigator.onLine && event?.type === 'workout-saved') setResult('Sync pending');
      else if (count && navigator.onLine) void triggerSync();
    }
    void refresh();
    const events = ['online', 'offline', 'workouts-changed', 'workout-saved'];
    events.forEach((e) => window.addEventListener(e, refresh));
    return () => {
      active = false;
      events.forEach((e) => window.removeEventListener(e, refresh));
    };
  }, [userId, triggerSync]);
  const label = !online ? 'Offline' : syncing ? 'Syncing…' : result || 'Online';
  return { online, syncing, pendingCount, triggerSync, label };
}
