import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useOfflineQuery, useOfflineMutation, type ApiMutationVars } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";

function apiMutation<T = unknown>(vars: ApiMutationVars) {
  return api<T>(vars.functionName, { method: vars.method, body: vars.body, params: vars.params });
}

interface PastBooking {
  id: string;
  rated: boolean;
  class_schedule?: {
    class_type?: { name?: string } | null;
    instructor?: { full_name?: string } | null;
  } | null;
}

export function useClassRating(bookingId: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, error, isOffline } = useOfflineQuery<{ past: PastBooking[] }>(
    ["classes", user?.id],
    async () => api<{ past: PastBooking[] }>("classes/my-bookings"),
    { enabled: !!user, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 * 24 },
  );

  const booking = (data?.past ?? []).find((b) => b.id === bookingId) ?? null;

  const rateM = useOfflineMutation<{ rating: unknown }>(apiMutation, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["classes", user?.id] });
    },
  });

  const submit = useCallback(
    async (stars: number, comment: string) => {
      try {
        const r = await rateM.mutateAsync({
          functionName: "classes/rate",
          method: "POST",
          body: { booking_id: bookingId, stars, comment: comment.trim() || undefined },
        });
        if (r.error) return { ok: false as const, error: r.error };
        return { ok: true as const };
      } catch (err) {
        return { ok: false as const, error: err instanceof Error ? err.message : "Erro ao enviar" };
      }
    },
    [rateM, bookingId],
  );

  return {
    className: booking?.class_schedule?.class_type?.name ?? "Aula",
    instructor: booking?.class_schedule?.instructor?.full_name ?? "seu instrutor",
    alreadyRated: !!booking?.rated,
    loading: isLoading,
    error,
    isOffline,
    submit,
  };
}
