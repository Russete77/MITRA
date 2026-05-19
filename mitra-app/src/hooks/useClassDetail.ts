import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useOfflineQuery, useOfflineMutation, type ApiMutationVars } from "@/hooks/useOfflineQuery";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";

function apiMutation<T = unknown>(vars: ApiMutationVars) {
  return api<T>(vars.functionName, { method: vars.method, body: vars.body, params: vars.params });
}

export interface ClassDetail {
  schedule: {
    id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    gym: { id: string; name: string } | null;
    instructor: { id: string; full_name: string } | null;
    class_type: {
      id: string;
      name: string;
      description: string | null;
      duration_minutes: number;
      color: string | null;
      spot_count: number | null;
      requires_plan_total: boolean;
      max_capacity: number;
    } | null;
  };
  booked_count: number;
  taken_spots: number[];
  user_booking: { id: string; status: string; spot_number: number | null } | null;
  can_book: boolean;
}

export function useClassDetail(scheduleId: string, date: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<ClassDetail>(
    ["class-detail", user?.id, scheduleId, date],
    async () =>
      api<ClassDetail>("classes/detail", { params: { id: scheduleId, date } }),
    { enabled: !!user && !!scheduleId && !!date, staleTime: 1000 * 60, gcTime: 1000 * 60 * 30 },
  );

  const invalidate = {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class-detail", user?.id, scheduleId, date] });
      queryClient.invalidateQueries({ queryKey: ["classes", user?.id] });
    },
  };
  const bookM = useOfflineMutation<{ waitlist: boolean }>(apiMutation, invalidate);
  const cancelM = useOfflineMutation<{ ok: boolean }>(apiMutation, invalidate);

  const book = useCallback(
    async (spotNumber?: number) => {
      try {
        const r = await bookM.mutateAsync({
          functionName: "classes/book",
          method: "POST",
          body: {
            class_schedule_id: scheduleId,
            class_date: date,
            ...(spotNumber ? { spot_number: spotNumber } : {}),
          },
        });
        if (r.error) return { success: false as const, error: r.error };
        return { success: true as const, waitlist: !!r.data?.waitlist };
      } catch (err) {
        return { success: false as const, error: err instanceof Error ? err.message : "Erro ao agendar" };
      }
    },
    [bookM, scheduleId, date],
  );

  const cancel = useCallback(
    async (bookingId: string) => {
      try {
        const r = await cancelM.mutateAsync({
          functionName: "classes/cancel",
          method: "POST",
          body: { booking_id: bookingId },
        });
        return !r.error;
      } catch {
        return false;
      }
    },
    [cancelM],
  );

  return {
    detail: data ?? null,
    loading: isLoading,
    error,
    isOffline,
    refresh: refetch,
    book,
    cancel,
  };
}
