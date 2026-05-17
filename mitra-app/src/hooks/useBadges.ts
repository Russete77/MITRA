// ============================================================================
// MITRA App — Hook de Conquistas / Gamificação
// ============================================================================
// Migrado para TanStack Query com cache persistente
// ============================================================================

import { useOfflineQuery } from "./useOfflineQuery";
import { useAuth } from "../providers/AuthProvider";
import { supabase } from "../lib/supabase";

export interface Badge {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  requirement_value: number;
  xp_reward: number;
  sort_order?: number;
}

export interface UserBadge {
  badge: Badge;
  earned_at: string;
}

export interface GamificationStats {
  xp: number;
  level: number;
  xpToNextLevel: number;
  xpProgress: number; // 0-100
}

export interface BadgesData {
  allBadges: Badge[];
  earnedBadges: UserBadge[];
  stats: GamificationStats;
}

export function useBadges() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<BadgesData>(
    ["badges", user?.id],
    async () => {
      // Sem rota no app-api: leitura direta (RLS protege user_badges/profiles)
      const [allRes, earnedRes, profRes] = await Promise.all([
        supabase
          .from("badges")
          .select("*")
          .order("sort_order", { ascending: true }),
        supabase
          .from("user_badges")
          .select("earned_at, badge:badges(*)")
          .eq("user_id", user?.id ?? ""),
        supabase
          .from("profiles")
          .select("xp, level")
          .eq("id", user?.id ?? "")
          .single(),
      ]);

      if (allRes.error) {
        return { data: null, error: allRes.error.message };
      }

      const xp = (profRes.data?.xp as number) ?? 0;
      const level = (profRes.data?.level as number) ?? 1;
      const xpToNextLevel = level * 100;
      const xpProgress = Math.min(
        100,
        Math.round(((xp % xpToNextLevel) / xpToNextLevel) * 100)
      );

      return {
        data: {
          allBadges: (allRes.data as Badge[]) ?? [],
          earnedBadges: (earnedRes.data as unknown as UserBadge[]) ?? [],
          stats: { xp, level, xpToNextLevel, xpProgress },
        },
        error: null,
      };
    },
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 10, // 10 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  const earnedSlugs = new Set(
    data?.earnedBadges?.map((ub) => ub.badge.slug) ?? []
  );

  return {
    allBadges: data?.allBadges ?? [],
    earnedBadges: data?.earnedBadges ?? [],
    earnedSlugs,
    stats: data?.stats ?? {
      xp: 0,
      level: 1,
      xpToNextLevel: 100,
      xpProgress: 0,
    },
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
  };
}
