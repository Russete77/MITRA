import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";

export interface SessionSet {
  id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  difficulty?: string | null;
  exercise?: { id: string; name: string; muscle_group: string; gif_url: string | null } | null;
}

export interface SessionDetail {
  id: string;
  started_at: string;
  completed_at: string | null;
  duration_minutes: number | null;
  exercises_completed: number | null;
  exercises_total: number | null;
  overall_difficulty: string | null;
  template?: { name: string; category: string } | null;
  plan_day?: { day_label: string; focus: string } | null;
  sets: SessionSet[];
}

export function useWorkoutSession(sessionId: string) {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    session: SessionDetail;
  }>(
    ["workout-session", user?.id, sessionId],
    async () =>
      api<{ session: SessionDetail }>("workouts/sessions", { params: { id: sessionId } }),
    { enabled: !!user && !!sessionId, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 },
  );

  return {
    session: data?.session ?? null,
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
