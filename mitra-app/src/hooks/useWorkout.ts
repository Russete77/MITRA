// ============================================================================
// MITRA App — Hook de Treinos
// ============================================================================
// Conforme doc v4 §7.1 F4 — Plano de treino, exercícios com GIFs
// Migrado para TanStack Query com cache persistente e offline support
// Suporte para periodização (dias A/B/C/D) e set logging detalhado
// ============================================================================

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useOfflineQuery,
  useOfflineMutation,
  type ApiMutationVars,
} from "./useOfflineQuery";
import { useAuth } from "../providers/AuthProvider";
import { api } from "../lib/api";

/** Executor padrão das mutações (path-based, compatível com a offline queue). */
function apiMutation<T = unknown>(vars: ApiMutationVars) {
  return api<T>(vars.functionName, {
    method: vars.method,
    body: vars.body,
    params: vars.params,
  });
}

export interface Exercise {
  id: string;
  name: string;
  slug: string;
  muscle_group: string;
  gif_url: string | null;
  sets: number;
  reps: string; // "12" ou "8-12"
  rest_seconds: number;
  load_kg?: number;
  previous_load_kg?: number; // carga da última sessão
  notes?: string;
  order: number;
  completed: boolean;
  superset_group?: string | null; // identificador de superset
}

export interface PlanDayExercise extends Exercise {
  plan_day_id: string;
}

export interface WorkoutPlanDay {
  id: string;
  plan_id: string;
  day: "A" | "B" | "C" | "D"; // dia do plano periodizado
  exercises: PlanDayExercise[];
  order: number;
}

export interface WorkoutPlan {
  id: string;
  name: string; // "Treino A", "Treino B", etc.
  description?: string;
  exercises?: Exercise[]; // suporte para planos legados sem dias
  plan_days?: WorkoutPlanDay[]; // novo formato com periodização
  created_by_name: string; // professor
  total_exercises: number;
  completed_exercises: number;
  is_periodized?: boolean; // indica se usa periodização
}

export interface WorkoutDay {
  id: string;
  plan_id: string;
  plan_day_id?: string;
  plan_name: string;
  started_at: string;
  completed_at?: string;
  exercises_done: number;
  exercises_total: number;
}

export interface WorkoutSet {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  reps: number;
  weight_kg: number;
  difficulty: "fácil" | "ideal" | "difícil";
  logged_at: string;
}

export interface WorkoutSessionLog {
  id: string;
  plan_id: string;
  plan_day_id?: string;
  started_at: string;
  sets: WorkoutSet[];
  overall_difficulty?: "fácil" | "ideal" | "difícil";
  notes?: string;
}

export function useWorkout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    plans: WorkoutPlan[];
    recentWorkouts: WorkoutDay[];
  }>(
    ["workouts", user?.id],
    async () => {
      const [plansRes, sessionsRes] = await Promise.all([
        api<{ plans: unknown[]; legacy_plans: unknown[] }>("workouts/plans"),
        api<{ sessions: unknown[] }>("workouts/sessions"),
      ]);

      if (plansRes.error) return { data: null, error: plansRes.error };

      const plans = [
        ...((plansRes.data?.plans as WorkoutPlan[]) ?? []),
        ...((plansRes.data?.legacy_plans as WorkoutPlan[]) ?? []),
      ];
      const recentWorkouts =
        (sessionsRes.data?.sessions as WorkoutDay[]) ?? [];

      return { data: { plans, recentWorkouts }, error: null };
    },
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5, // 5 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  const invalidate = {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workouts", user?.id] });
    },
  };

  // POST /workouts/sessions → { session }
  const startWorkoutMutation = useOfflineMutation<{ session: { id: string } }>(
    apiMutation,
    invalidate
  );
  // POST /workouts/log-set → { set }
  const logSetMutation = useOfflineMutation<{ set: unknown }>(apiMutation, invalidate);
  // POST /workouts/complete → { ok, session }
  const finishWorkoutMutation = useOfflineMutation<{ ok: boolean }>(
    apiMutation,
    invalidate
  );
  // POST /workouts/exercise-feedback → { ok }
  const logDifficultyMutation = useOfflineMutation<{ ok: boolean }>(apiMutation);

  const startWorkout = useCallback(
    async (planId: string, planDayId?: string) => {
      try {
        const body: Record<string, unknown> = { plan_id: planId };
        if (planDayId) body.plan_day_id = planDayId;
        const result = await startWorkoutMutation.mutateAsync({
          functionName: "workouts/sessions",
          method: "POST",
          body,
        });
        return result?.data?.session?.id ?? null;
      } catch (err) {
        console.error("Erro ao iniciar workout:", err);
        return null;
      }
    },
    [startWorkoutMutation]
  );

  const logSet = useCallback(
    async (
      sessionId: string,
      exerciseId: string,
      setNumber: number,
      reps: number,
      weightKg: number,
      difficulty: "fácil" | "ideal" | "difícil"
    ) => {
      try {
        await logSetMutation.mutateAsync({
          functionName: "workouts/log-set",
          method: "POST",
          body: {
            session_id: sessionId,
            exercise_id: exerciseId,
            set_number: setNumber,
            reps,
            weight_kg: weightKg,
            difficulty,
          },
        });
      } catch (err) {
        console.error("Erro ao registrar série:", err);
      }
    },
    [logSetMutation]
  );

  const logExerciseDifficulty = useCallback(
    async (
      sessionId: string,
      exerciseId: string,
      difficulty: "fácil" | "ideal" | "difícil"
    ) => {
      try {
        await logDifficultyMutation.mutateAsync({
          functionName: "workouts/exercise-feedback",
          method: "POST",
          body: {
            session_id: sessionId,
            exercise_id: exerciseId,
            difficulty,
          },
        });
      } catch (err) {
        console.error("Erro ao registrar dificuldade:", err);
      }
    },
    [logDifficultyMutation]
  );

  // O backend não tem endpoint de progresso por exercício nem de carga
  // avulsa: a carga é capturada por série em /workouts/log-set (weight_kg)
  // e o progresso é derivado das séries. Mantidos como no-op para preservar
  // a API consumida pelas telas.
  const completeExercise = useCallback(
    async (_sessionId: string, _exercisesDone: number) => {
      /* no-op: progresso derivado das séries */
    },
    []
  );

  const saveExerciseLoad = useCallback(
    async (_sessionId: string, _exerciseId: string, _loadKg: number) => {
      /* no-op: carga registrada por série em log-set */
    },
    []
  );

  const finishWorkout = useCallback(
    async (sessionId: string, totalDone: number, difficulty?: "fácil" | "ideal" | "difícil") => {
      const body: Record<string, unknown> = {
        session_id: sessionId,
        // backend (workouts/complete) lê `exercises_completed` — manter o nome
        // do campo alinhado ou a contagem é persistida como null/0.
        exercises_completed: totalDone,
      };
      if (difficulty) body.overall_difficulty = difficulty;
      await finishWorkoutMutation.mutateAsync({
        functionName: "workouts/complete",
        method: "POST",
        body,
      });
    },
    [finishWorkoutMutation]
  );

  return {
    plans: data?.plans ?? [],
    recentWorkouts: data?.recentWorkouts ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
    startWorkout,
    logSet,
    logExerciseDifficulty,
    completeExercise,
    saveExerciseLoad,
    finishWorkout,
  };
}
