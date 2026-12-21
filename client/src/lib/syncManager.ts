import { listPendingWorkouts, markWorkoutSynced } from '../db/indexedDB';
import { api } from './api';

let syncInFlight: Promise<{ synced: number; remaining: number }> | null = null;

export async function getPendingSyncCount(userId: string): Promise<number> {
  if (!userId) return 0;
  try {
    const pending = await listPendingWorkouts(userId);
    return pending.length;
  } catch {
    return 0;
  }
}

export async function syncPendingWorkouts(
  userId: string,
): Promise<{ synced: number; remaining: number }> {
  if (!userId) return { synced: 0, remaining: 0 };
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const remaining = await getPendingSyncCount(userId);
      return { synced: 0, remaining };
    }

    const pending = await listPendingWorkouts(userId).catch(() => []);
    if (pending.length === 0) {
      return { synced: 0, remaining: 0 };
    }

    let synced = 0;
    let remaining = 0;

    pending.sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    for (const session of pending) {
      try {
        const { data } = await api.post<{ workout: { id: string } }>('/workouts', {
          clientSessionId: session.clientSessionId,
          cameraCounted: session.cameraCounted,
          ghostTarget: session.ghostTarget,
          reps: session.reps,
          duration: session.duration,
          startedAt: session.startedAt,
          completedAt: session.completedAt,
        });
        await markWorkoutSynced(session.clientSessionId, data.workout.id);
        synced += 1;
      } catch {
        remaining += 1;
      }
    }

    return { synced, remaining };
  })();

  try {
    return await syncInFlight;
  } finally {
    syncInFlight = null;
  }
}
