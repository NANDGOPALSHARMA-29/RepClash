import { cachePlans, cachedPlans } from '../lib/missionSchedule';
import { cachedCollection, cacheCollection, type Equipment } from '../lib/achievements';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { listLocalWorkouts } from '../db/indexedDB';
import type { WorkoutSession } from '../types/workout';
import { buildProgress, type HistoryStats } from '../lib/playerProgress';
import { useIndiaDay } from './useIndiaDay';

export function useWorkouts() {
  const day = useIndiaDay();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState({
    sessions: [] as WorkoutSession[],
    stats: buildProgress([]),
    error: '',
    loading: true,
  });
  const reload = () => setRevision((v) => v + 1);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      const local = await listLocalWorkouts(userId).catch(() => null);
      if (!active) return;
      const cached = local ?? [];
      const fallback = {
        missionPlans: cachedPlans(),
        days: [],
        achievements: cachedCollection(userId),
      };
      try {
        if (!navigator.onLine) throw new Error();
        const options = { timeout: 10000, signal: controller.signal };
        const [list, totals] = await Promise.all([
          api.get<{ workouts: WorkoutSession[] }>('/workouts', options),
          api.get<HistoryStats>('/workouts/stats', options).catch(() => null),
        ]);
        if (!active) return;
        const remote = list.data.workouts.map((w) => ({ ...w, syncStatus: 'synced' as const }));
        const ids = new Set(remote.map((w) => w.clientSessionId));
        const pending = cached.filter(
          (w) => w.syncStatus !== 'synced' && !ids.has(w.clientSessionId),
        );
        const sessions = [...pending, ...remote].sort((a, b) =>
          b.completedAt.localeCompare(a.completedAt),
        );
        if (active && totals?.data.achievements) cacheCollection(userId, totals.data.achievements);
        if (active && totals?.data.missionPlans) cachePlans(totals.data.missionPlans);
        const stats = totals?.data.days
          ? buildProgress(pending, { ...fallback, ...totals.data })
          : buildProgress(sessions, fallback);
        if (active)
          setData({
            sessions,
            stats,
            loading: false,
            error: !local
              ? 'Local storage unavailable. Showing account data only.'
              : !totals?.data.days
                ? 'Totals unavailable. Showing recent sessions only.'
                : '',
          });
      } catch {
        if (active)
          setData({
            sessions: cached,
            stats: buildProgress(cached, fallback),
            loading: false,
            error: !local
              ? 'Could not load workouts.'
              : cached.length
                ? 'Showing only workouts saved on this device.'
                : 'No workouts available on this device. Reconnect to load history.',
          });
      }
    }
    void load();
    window.addEventListener('workouts-synced', reload);
    window.addEventListener('online', reload);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener('workouts-synced', reload);
      window.removeEventListener('online', reload);
    };
  }, [userId, revision, day]);
  async function equip(selection: Equipment) {
    const response = await api.patch<{ equipment: Equipment }>('/workouts/equipment', selection, {
      timeout: 10000,
    });
    const equipment = response.data.equipment;
    cacheCollection(userId, { ...data.stats.achievements, equipment });
    setData((old) => ({
      ...old,
      stats: { ...old.stats, achievements: { ...old.stats.achievements, equipment } },
    }));
  }
  return { ...data, day, reload, equip };
}
