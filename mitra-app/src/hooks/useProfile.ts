// ============================================================================
// MITRA App — Hook: useProfile
// ============================================================================
// Usa TanStack Query com cache persistente para offline support
// Carrega perfil via API (substituindo supabase direto)
// ============================================================================

import { useOfflineQuery } from "./useOfflineQuery";
import { useAuth } from "@/providers/AuthProvider";
import { apiUnwrap } from "@/lib/api";

// Tipo local caso o import do backend não funcione no monorepo
export interface MitraProfile {
  id: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: string;
  face_enrolled: boolean;
  total_checkins: number;
  current_streak: number;
  longest_streak: number;
  last_checkin_at: string | null;
  created_at: string;
}

export function useProfile() {
  const { user } = useAuth();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<MitraProfile>(
    ["profile", user?.id],
    () => apiUnwrap<MitraProfile>("profile/me", "profile"),
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5, // 5 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
  );

  return {
    profile: data,
    isLoading,
    error,
    refetch,
    isOffline,
  };
}
