// Types and constants for training plans
export type PeriodizationType = "single" | "ab" | "abc" | "abcd";
export type WorkoutPlanStatus = "draft" | "active" | "completed" | "archived";
export type DayLabel = "A" | "B" | "C" | "D";
export type ExerciseTechnique =
  | "normal"
  | "drop_set"
  | "rest_pause"
  | "super_set"
  | "bi_set"
  | "giant_set"
  | "FST7"
  | "myo_reps";

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  load_kg: number;
  rest_seconds: number;
  tempo: string;
  technique: ExerciseTechnique;
  superset_group?: number;
}

export interface WorkoutDay {
  label: DayLabel;
  focus: string;
  warmup: string;
  cooldown: string;
  exercises: Exercise[];
}

export interface Student {
  id: string;
  name: string;
  avatar?: string;
}

export interface TrainingPlan {
  id: string;
  student_id: string;
  student?: Student;
  title: string;
  goal: string;
  periodization: PeriodizationType;
  cycle_weeks: number;
  current_week: number;
  status: WorkoutPlanStatus;
  created_at: string;
  updated_at: string;
  instructor_id: string;
  instructor_name?: string;
  days: WorkoutDay[];
}

export const PERIODIZATION_LABELS: Record<PeriodizationType, string> = {
  single: "Semana Única",
  ab: "A/B",
  abc: "A/B/C",
  abcd: "A/B/C/D",
};

export const PERIODIZATION_DAYS: Record<PeriodizationType, number> = {
  single: 1,
  ab: 2,
  abc: 3,
  abcd: 4,
};

export const STATUS_COLORS: Record<WorkoutPlanStatus, string> = {
  draft: "bg-yellow-100 text-yellow-800",
  active: "bg-green-100 text-green-800",
  completed: "bg-blue-100 text-blue-800",
  archived: "bg-gray-100 text-gray-800",
};

export const STATUS_LABELS: Record<WorkoutPlanStatus, string> = {
  draft: "Rascunho",
  active: "Ativo",
  completed: "Completo",
  archived: "Arquivado",
};

export const EXERCISE_TECHNIQUE_LABELS: Record<ExerciseTechnique, string> = {
  normal: "Normal",
  drop_set: "Drop Set",
  rest_pause: "Rest-Pause",
  super_set: "Super Set",
  bi_set: "Bi Set",
  giant_set: "Giant Set",
  FST7: "FST-7",
  myo_reps: "Myo Reps",
};

export const GOAL_OPTIONS = [
  { value: "strength", label: "Força" },
  { value: "hypertrophy", label: "Hipertrofia" },
  { value: "endurance", label: "Resistência" },
  { value: "power", label: "Potência" },
  { value: "weight_loss", label: "Perda de Peso" },
  { value: "performance", label: "Performance" },
];
