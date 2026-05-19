import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";

export interface PrProgressionPoint {
  performed_at: string;
  load_kg: number | null;
  is_pr: boolean;
}

export interface PrDetail {
  exercise_id: string;
  exercise: { id: string; name: string; muscle_group: string } | null;
  current: number | null;
  previous: number | null;
  delta_kg: number | null;
  records: { load_kg: number | null; reps_completed: number | null; performed_at: string }[];
  progression: PrProgressionPoint[];
}

export function usePrDetail(exerciseId: string) {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<PrDetail>(
    ["pr-detail", user?.id, exerciseId],
    async () =>
      api<PrDetail>("workouts/prs", { params: { exercise_id: exerciseId } }),
    { enabled: !!user && !!exerciseId, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 },
  );

  return {
    pr: data ?? null,
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
