// Type definitions for Student Training Profile

export interface StudentTrainingOverview {
  id: string;
  name: string;
  avatar?: string;
  currentStreak: number;
  lastCheckIn?: string;
  sessionsLast30d: number;
  sessionsLast30dTrend: number; // percentage change
  averageDuration: number; // minutes
  averageRating: number; // 0-5
  activePlan?: {
    id: string;
    title: string;
    goal: string;
    periodizationType: 'linear' | 'undulating' | 'daily' | 'block';
    currentWeek: number;
    totalWeeks: number;
    weeklyDays: WeeklyDay[];
  };
}

export interface WeeklyDay {
  day: 'A' | 'B' | 'C' | 'D';
  sessionCount: number;
  focusArea: string;
  completed: boolean;
}

export interface TrainingSession {
  id: string;
  date: string;
  dayLabel: 'A' | 'B' | 'C' | 'D';
  duration: number; // minutes
  exercises: number;
  rating: number; // 0-5
  notes?: string;
}

export interface LoadHistoryEntry {
  exerciseName: string;
  date: string;
  load: number; // kg or lb
  reps?: number;
  isPR?: boolean;
}

export interface VolumeChartData {
  week: string;
  sessionCount: number;
  totalDuration: number; // minutes
}

export interface TrainingNote {
  id: string;
  content: string;
  category: NoteCategory;
  createdAt: string;
  createdBy: string;
  pinned: boolean;
}

export type NoteCategory = 'progresso' | 'lesão' | 'preferência' | 'comportamento' | 'atualização de objetivo';

export interface CreateNotePayload {
  content: string;
  category: NoteCategory;
  pinned: boolean;
}

export interface TrainingLoadResponse {
  exerciseName: string;
  history: LoadHistoryEntry[];
  maxLoad: number;
  minLoad: number;
  currentLoad: number;
  prCount: number;
}
