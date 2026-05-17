// ============================================================================
// MITRA App — Hook de Upsell Inteligente
// ============================================================================
// Migrado para TanStack Query com cache persistente
// ============================================================================

import { useCallback } from "react";
import { useOfflineQuery } from "./useOfflineQuery";
import { useAuth } from "../providers/AuthProvider";
import { supabase } from "../lib/supabase";

export interface UpsellRecommendation {
  upsell_type: string;
  reason: string;
  suggested_plan_id: string;
  suggested_plan_name: string;
  suggested_plan_price: number;
  current_plan_price: number;
  price_diff: number;
}

export function useUpsell() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<
    UpsellRecommendation[]
  >(
    ["upsell", user?.id],
    async () => {
      // Sem rota no app-api: usa a function get_upsell_recommendations (00007)
      const { data, error } = await supabase.rpc(
        "get_upsell_recommendations",
        { p_user_id: user?.id ?? "" }
      );
      if (error) return { data: null, error: error.message };
      return {
        data: (data as UpsellRecommendation[]) ?? [],
        error: null,
      };
    },
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 30, // 30 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  const trackEvent = useCallback(
    async (
      upsellType: string,
      action: "shown" | "clicked" | "dismissed",
      suggestedPlanId: string
    ) => {
      if (!user) return;
      // RLS permite o próprio usuário inserir em upsell_events (00007)
      await supabase.from("upsell_events").insert({
        user_id: user.id,
        upsell_type: upsellType,
        suggested_plan_id: suggestedPlanId,
        action,
      });
    },
    [user]
  );

  return {
    recommendations: data ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
    trackEvent,
  };
}
