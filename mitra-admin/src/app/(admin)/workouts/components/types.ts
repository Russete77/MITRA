// ============================================================================
// MITRA Admin — Workouts Types & Constants
// ============================================================================

export interface WorkoutTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  exercises_count: number;
  assigned_count: number;
  created_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  muscle_group: string;
  equipment: string;
  gif_url: string | null;
}

export interface TemplateExercise {
  id: string;
  exercise: Exercise;
  sets: number;
  reps: string;
  rest_seconds: number;
  order: number;
  notes: string | null;
}

export interface TemplateDetail extends WorkoutTemplate {
  exercises: TemplateExercise[];
}

export interface SelectedExercise {
  exercise_id: string;
  sets: number;
  reps: string;
  rest_seconds: number;
}

export const DIFFICULTY_BADGE: Record<string, string> = {
  beginner: "badge-success",
  intermediate: "badge-warning",
  advanced: "badge-error",
};

export const DIFFICULTY_LABEL: Record<string, string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};
