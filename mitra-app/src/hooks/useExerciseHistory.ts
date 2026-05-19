import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";

export interface LoadPoint {
  exercise_id: string;
  load_kg: number | null;
  reps_completed: number | null;
  is_pr: boolean;
  performed_at: string;
  session_id: string | null;
  exercises?: { name: string; muscle_group: string } | null;
}

export function useExerciseHistory(exerciseId: string) {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    load_progression: LoadPoint[];
  }>(
    ["exercise-history", user?.id, exerciseId],
    async () =>
      api<{ load_progression: LoadPoint[] }>("workouts/evolution", {
        params: { exercise_id: exerciseId, days: 365 },
      }),
    { enabled: !!user && !!exerciseId, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 },
  );

  const points = data?.load_progression ?? [];
  return {
    points,
    name: points[0]?.exercises?.name ?? "Exercício",
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
