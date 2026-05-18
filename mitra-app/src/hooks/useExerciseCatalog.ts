// ============================================================================
// MITRA App — Hook: Catálogo/Biblioteca de exercícios (design-ref #27)
// ============================================================================
// Consome GET workouts/exercises (q / muscle_group / limit / offset).
// ============================================================================

import { useMemo } from "react";
import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";
import { buildCatalogParams } from "@/lib/workout";

export interface CatalogExercise {
  id: string;
  name: string;
  slug: string | null;
  muscle_group: string;
  gif_url: string | null;
  video_url: string | null;
  video_duration_seconds: number | null;
}

export function useExerciseCatalog(q: string, muscle: string) {
  const { user } = useAuth();
  const params = useMemo(
    () => buildCatalogParams({ q, muscle, limit: 50, offset: 0 }),
    [q, muscle],
  );

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    exercises: CatalogExercise[];
    total: number;
  }>(
    ["exercise-catalog", user?.id, params.q ?? "", params.muscle_group ?? ""],
    async () =>
      api<{ exercises: CatalogExercise[]; total: number }>(
        "workouts/exercises",
        { params },
      ),
    { enabled: !!user, staleTime: 1000 * 60 * 10, gcTime: 1000 * 60 * 60 },
  );

  return {
    exercises: data?.exercises ?? [],
    total: data?.total ?? 0,
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
  };
}
