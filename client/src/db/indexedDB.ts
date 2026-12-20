import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { WorkoutSession } from '../types/workout';

interface RepClashDB extends DBSchema {
  workouts: {
    key: string; // clientSessionId
    value: WorkoutSession;
    indexes: { 'by-sync-status': string; 'by-completed-at': string };
  };
}

const DB_NAME = 'rep-clash-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<RepClashDB>> | null = null;

function getDB(): Promise<IDBPDatabase<RepClashDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RepClashDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('workouts')) {
          const store = db.createObjectStore('workouts', { keyPath: 'clientSessionId' });
          store.createIndex('by-sync-status', 'syncStatus');
          store.createIndex('by-completed-at', 'completedAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveLocalWorkout(session: WorkoutSession): Promise<void> {
  const db = await getDB();
  await db.put('workouts', session);
}

export async function markWorkoutSynced(
  clientSessionId: string,
  serverId: string,
): Promise<void> {
  const db = await getDB();
  const existing = await db.get('workouts', clientSessionId);
  if (!existing) return;
  await db.put('workouts', {
    ...existing,
    id: serverId,
    syncStatus: 'synced',
  });
}

export async function listLocalWorkouts(userId: string): Promise<WorkoutSession[]> {
  if (!userId) return [];
  const db = await getDB();
  const all = await db.getAllFromIndex('workouts', 'by-completed-at');
  return all.filter((w) => w.userId === userId).reverse();
}

export async function listPendingWorkouts(userId: string): Promise<WorkoutSession[]> {
  if (!userId) return [];
  const db = await getDB();
  const all = await db.getAllFromIndex('workouts', 'by-sync-status', 'pending');
  return all.filter((w) => w.userId === userId);
}

export async function deleteLocalWorkout(clientSessionId: string): Promise<void> {
  const db = await getDB();
  await db.delete('workouts', clientSessionId);
}
