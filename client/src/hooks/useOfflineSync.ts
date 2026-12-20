import { useCallback, useEffect, useState } from 'react';
import { getPendingSyncCount, syncPendingWorkouts } from '../lib/syncManager';

export function useOfflineSync(userId: string | undefined) {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const runSync = useCallback(async () => {
    if (!userId) return;
    setSyncing(true);
    try {
      const result = await syncPendingWorkouts(userId);
      setPendingCount(result.remaining);
    } finally {
      setSyncing(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    let active = true;
    void getPendingSyncCount(userId).then((count) => {
      if (!active) return;
      setPendingCount(count);
      if (count > 0 && navigator.onLine) {
        setSyncing(true);
        void syncPendingWorkouts(userId)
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
      void getPendingSyncCount(userId).then((count) => {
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
  }, [userId, runSync]);

  return { online, syncing, pendingCount: userId ? pendingCount : 0, triggerSync: runSync };
}
