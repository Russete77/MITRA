// ============================================================================
// MITRA App — Hook de Check-ins do Aluno
// ============================================================================
// Conforme doc v4 §7.1 F2 — Histórico, streak, stats do mês
// Migrado para TanStack Query com cache persistente
// ============================================================================

import { useOfflineQuery } from "./useOfflineQuery";
import { useAuth } from "../providers/AuthProvider";
import { api } from "@/lib/api";

interface StatsResponse {
  total: number;
  current_streak: number;
  longest_streak: number;
  last_checkin: string | null;
  this_week: number;
  this_month: number;
}

interface HistoryResponse {
  checkins: Array<{
    id: string;
    checked_in_at: string;
    gym?: { id: string; name: string; slug: string } | null;
  }>;
  total: number;
}

export interface CheckinStats {
  thisMonth: number;
  lastMonth: number;
  currentStreak: number;
  bestStreak: number;
  weekFrequency: number; // dias/semana no mês atual
}

export interface CheckinEntry {
  id: string;
  gym_name: string;
  checked_in_at: string;
}

export interface CheckinData {
  stats: CheckinStats;
  history: CheckinEntry[];
}

export function useCheckins() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<CheckinData>(
    ["checkins", user?.id],
    async () => {
      const [statsRes, histRes] = await Promise.all([
        api<StatsResponse>("checkins/stats"),
        api<HistoryResponse>("checkins/history", { params: { limit: 50 } }),
      ]);

      if (statsRes.error) return { data: null, error: statsRes.error };

      const s = statsRes.data;
      const stats: CheckinStats = {
        thisMonth: s?.this_month ?? 0,
        lastMonth: 0, // backend não expõe; placeholder
        currentStreak: s?.current_streak ?? 0,
        bestStreak: s?.longest_streak ?? 0,
        weekFrequency: s?.this_week ?? 0,
      };

      const history: CheckinEntry[] = (histRes.data?.checkins ?? []).map((c) => ({
        id: c.id,
        gym_name: c.gym?.name ?? "—",
        checked_in_at: c.checked_in_at,
      }));

      return { data: { stats, history }, error: null };
    },
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5, // 5 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  return {
    stats: data?.stats ?? {
      thisMonth: 0,
      lastMonth: 0,
      currentStreak: 0,
      bestStreak: 0,
      weekFrequency: 0,
    },
    history: data?.history ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
  };
}
