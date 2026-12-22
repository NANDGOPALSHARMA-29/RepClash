import { listPendingWorkouts, markWorkoutSynced } from '../db/indexedDB';
import { api } from './api';

const syncInFlight = new Map<string, Promise<{ synced: number; remaining: number }>>();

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
  const existing = syncInFlight.get(userId);
  if (existing) return existing;

  const task = (async () => {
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
          ownerId: userId,
          clientSessionId: session.clientSessionId,
          cameraCounted: session.cameraCounted,
          ghostTarget: session.ghostTarget,
          reps: session.reps,
          duration: session.duration,
          startedAt: session.startedAt,
          completedAt: session.completedAt,
        }, { timeout: 10000 });
        await markWorkoutSynced(session.clientSessionId, data.workout.id);
        synced += 1;
      } catch {
        remaining += 1;
      }
    }

    return { synced, remaining };
  })();

  syncInFlight.set(userId, task);
  try {
    return await task;
  } finally {
    syncInFlight.delete(userId);
  }
}
