// ============================================================================
// MITRA App — Domínio de treino: normalização do plano + helpers de UI
// ============================================================================

export interface PlanExercise {
  id: string; // plan_exercise_id
  exercise_id: string;
  order_index: number;
  sets: number;
  reps: string; // "10" | "8-12" | "até falha"
  rest_seconds: number;
  load_kg?: number | null;
  technique?: string | null;
  notes?: string | null;
  previous_load?: { load_kg: number; reps: number; date: string } | null;
  exercise: {
    id: string;
    name: string;
    muscle_group: string;
    gif_url: string | null;
    equipment?: string | null;
  };
}

export interface WorkoutPlanShape {
  id: string;
  name: string;
  status?: string;
  goal?: string | null;
  periodization?: string | null;
  total_exercises?: number;
  days?: { id: string; day_label?: string; focus?: string; order_index?: number; exercises: PlanExercise[] }[];
  exercises?: PlanExercise[]; // legado
}

/** Lista achatada dos exercícios do plano (periodizado: 1º dia; legado: plan.exercises). */
export function planExercises(plan: WorkoutPlanShape | null | undefined): PlanExercise[] {
  if (!plan) return [];
  if (plan.days && plan.days.length > 0) {
    const ordered = [...plan.days].sort(
      (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0),
    );
    return ordered.flatMap((d) =>
      [...(d.exercises || [])].sort((a, b) => a.order_index - b.order_index),
    );
  }
  return [...(plan.exercises || [])].sort((a, b) => a.order_index - b.order_index);
}

/** Estimativa grosseira: ~45s por série + descanso entre séries. */
export function estimateMinutes(exs: PlanExercise[]): number {
  let seconds = 0;
  for (const e of exs) {
    const sets = Math.max(1, e.sets || 1);
    seconds += sets * 45 + Math.max(0, sets - 1) * (e.rest_seconds || 60);
  }
  return Math.round(seconds / 60);
}

export function formatLoad(kg: number | null | undefined): string {
  return kg && kg > 0 ? `${kg} kg` : "—";
}

/** Primeiro inteiro de "8-12"/"10"; "até falha" → 0. */
export function parseRepsTarget(reps: string): number {
  const m = String(reps).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

export type Difficulty = "fácil" | "ideal" | "difícil";

/** Rótulos do design (#12) → enum do hook. */
export function uiToDifficulty(label: "Pesado" | "No ponto" | "Fácil"): Difficulty {
  if (label === "Pesado") return "difícil";
  if (label === "Fácil") return "fácil";
  return "ideal";
}

// ============================================================================
// AA1b — Biblioteca de exercícios / histórico / PR
// ============================================================================

/** Segundos → "M:SS". Vazio quando ausente/0 (UI esconde a label). */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Delta de PR (atual − anterior). null se faltar qualquer um dos dois. */
export function prDelta(
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null {
  if (current == null || previous == null) return null;
  return current - previous;
}

export interface CatalogInput {
  q: string;
  muscle: string;
  limit: number;
  offset: number;
}

/** Monta os params do GET workouts/exercises (omite vazios; 'Todos' = sem filtro; limit 1..50). */
export function buildCatalogParams(
  input: CatalogInput,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  const q = (input.q || "").trim();
  if (q) params.q = q;
  const muscle = (input.muscle || "").trim();
  if (muscle && muscle.toLowerCase() !== "todos") params.muscle_group = muscle;
  params.limit = Math.min(50, Math.max(1, Math.floor(input.limit ?? 30)));
  params.offset = Math.max(0, Math.floor(input.offset ?? 0));
  return params;
}
