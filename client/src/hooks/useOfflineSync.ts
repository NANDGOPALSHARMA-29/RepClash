import { useCallback, useEffect, useState } from 'react';
import { getPendingSyncCount, syncPendingWorkouts } from '../lib/syncManager';

export function useOfflineSync(enabled: boolean) {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const runSync = useCallback(async () => {
    if (!enabled) return;
    setSyncing(true);
    try {
      const result = await syncPendingWorkouts();
      setPendingCount(result.remaining);
    } finally {
      setSyncing(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    void getPendingSyncCount().then((count) => {
      if (!active) return;
      setPendingCount(count);
      if (count > 0 && navigator.onLine) {
        setSyncing(true);
        void syncPendingWorkouts()
          .then((result) => {
            if (active) setPendingCount(result.remaining);
          })
          .finally(() => {
            if (active) setSyncing(false);
          });
      }
    });

    const handleOnline = () => {
      setOnline(true);
      void runSync();
    };
    const handleOffline = () => {
      setOnline(false);
      void getPendingSyncCount().then((count) => {
        if (active) setPendingCount(count);
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [enabled, runSync]);

  return { online, syncing, pendingCount, triggerSync: runSync };
}
