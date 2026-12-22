export type SyncStatus = 'synced' | 'pending' | 'local';

export interface WorkoutEvidence {
  campaignQuest?: number;
  cameraCounted?: boolean;
  ghostTarget?: { reps: number; duration: number };
}
export interface WorkoutSession extends WorkoutEvidence {
  morningDate?: string;
  ghostWin?: boolean;
  id: string;
  userId?: string;
  clientSessionId: string;
  reps: number;
  duration: number; // seconds
  startedAt: string; // ISO string
  completedAt: string; // ISO string
  syncStatus: SyncStatus;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  label: string; // Mon, Tue, ...
  reps: number;
  sessions: number;
}

export interface DashboardStats {
  todayReps: number;
  todaySessions: number;
  lifetimeReps: number;
  currentStreak: number;
  weeklyActivity: DailyActivity[];
  dailyGoal: number;
}
