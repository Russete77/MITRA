// ============================================================================
// MITRA App — Hook de Evolução do Treino
// ============================================================================
// Carrega dados de evolução, PRS, estatísticas de sessões
// Usa TanStack Query com cache persistente e offline support
// ============================================================================

import { useCallback } from "react";
import { useOfflineQuery } from "./useOfflineQuery";
import { useAuth } from "../providers/AuthProvider";
import { api } from "../lib/api";

export interface PersonalRecord {
  id: string;
  exercise_id: string;
  exercise_name: string;
  muscle_group: string;
  weight_kg: number;
  reps: number;
  achieved_at: string;
  session_id: string;
}

export interface EvolutionData {
  total_sessions_30d: number;
  total_prs: number;
  current_streak: number;
  longest_streak: number;
  avg_sessions_per_week: number;
  load_progression: Array<{
    exercise_id: string;
    exercise_name: string;
    previous_load: number;
    current_load: number;
    improvement_percent: number;
  }>;
  weekly_frequency: Array<{
    week: number;
    year: number;
    sessions_count: number;
  }>;
}

export function useEvolution() {
  const { user } = useAuth();

  const { data: evolutionData, isLoading: evolutionLoading, error: evolutionError, refetch: refetchEvolution, isOffline } = useOfflineQuery<EvolutionData>(
    ["evolution", user?.id],
    async () => {
      const res = await api<{
        load_progression: EvolutionData["load_progression"];
        weekly_summary: unknown[];
        total_sessions: number;
        total_prs: number;
      }>("workouts/evolution");
      if (res.error) return { data: null, error: res.error };
      const d = res.data;
      const evolution: EvolutionData = {
        total_sessions_30d: d?.total_sessions ?? 0,
        total_prs: d?.total_prs ?? 0,
        current_streak: 0,
        longest_streak: 0,
        avg_sessions_per_week: 0,
        load_progression: d?.load_progression ?? [],
        weekly_frequency:
          (d?.weekly_summary as EvolutionData["weekly_frequency"]) ?? [],
      };
      return { data: evolution, error: null };
    },
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 10, // 10 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  const { data: prsData, isLoading: prsLoading, error: prsError, refetch: refetchPrs } = useOfflineQuery<{
    prs: PersonalRecord[];
  }>(
    ["workouts-prs", user?.id],
    async () => {
      const res = await api<{ personal_records: PersonalRecord[] }>(
        "workouts/prs"
      );
      if (res.error) return { data: null, error: res.error };
      return {
        data: { prs: res.data?.personal_records ?? [] },
        error: null,
      };
    },
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 10, // 10 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  const refresh = useCallback(async () => {
    await Promise.all([refetchEvolution(), refetchPrs()]);
  }, [refetchEvolution, refetchPrs]);

  return {
    evolution: evolutionData,
    prs: prsData?.prs ?? [],
    loading: evolutionLoading || prsLoading,
    isOffline,
    error: evolutionError || prsError,
    refresh,
  };
}
