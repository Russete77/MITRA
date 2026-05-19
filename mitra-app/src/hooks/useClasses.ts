// ============================================================================
// MITRA App — Hook de Aulas e Agendamento
// ============================================================================
// Migrado para TanStack Query com cache persistente e offline support
// ============================================================================

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useOfflineQuery,
  useOfflineMutation,
  type ApiMutationVars,
} from "./useOfflineQuery";
import { useAuth } from "../providers/AuthProvider";
import { api } from "@/lib/api";
import { normalizeSchedule, type ScheduleRaw, type ClassRow } from "@/lib/classes";

function apiMutation<T = unknown>(vars: ApiMutationVars) {
  return api<T>(vars.functionName, {
    method: vars.method,
    body: vars.body,
    params: vars.params,
  });
}

export function useClasses() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  const gymId = profile?.home_gym_id;
  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<{
    schedules: ClassRow[];
    bookings: any[];
    past: any[];
  }>(
    ["classes", user?.id, gymId],
    async () => {
      const [schedRes, bookRes] = await Promise.all([
        gymId
          ? api<{ schedules: ScheduleRaw[] }>("gyms/classes", { params: { gym_id: gymId } })
          : Promise.resolve({ data: { schedules: [] }, error: null }),
        api<{ bookings: any[]; past: any[] }>("classes/my-bookings"),
      ]);
      if (schedRes.error) return { data: null, error: schedRes.error };
      if (bookRes.error) {
        // Agenda ainda renderiza; badges "AGENDADO"/banner de avaliar degradam p/ vazio.
        console.warn("[useClasses] my-bookings falhou:", bookRes.error);
      }
      return {
        data: {
          schedules: (schedRes.data?.schedules ?? []).map(normalizeSchedule),
          bookings: bookRes.data?.bookings ?? [],
          past: bookRes.data?.past ?? [],
        },
        error: null,
      };
    },
    { enabled: !!user, staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 60 * 24 },
  );

  const invalidate = {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["classes", user?.id] });
    },
  };
  const bookClassMutation = useOfflineMutation<{ waitlist: boolean }>(
    apiMutation,
    invalidate
  );
  const cancelBookingMutation = useOfflineMutation<{ ok: boolean }>(
    apiMutation,
    invalidate
  );

  const bookClass = useCallback(
    async (scheduleId: string, classDate: string, spotNumber?: number) => {
      if (!user) return { success: false as const, error: "Não autenticado" };
      try {
        const res = await bookClassMutation.mutateAsync({
          functionName: "classes/book",
          method: "POST",
          body: {
            class_schedule_id: scheduleId,
            class_date: classDate,
            ...(spotNumber ? { spot_number: spotNumber } : {}),
          },
        });
        if (res.error) return { success: false as const, error: res.error };
        return { success: true as const, waitlist: !!res.data?.waitlist };
      } catch (err) {
        return {
          success: false as const,
          error: err instanceof Error ? err.message : "Erro ao agendar",
        };
      }
    },
    [user, bookClassMutation],
  );

  const cancelBooking = useCallback(
    async (bookingId: string) => {
      if (!user) return false;

      try {
        const r = await cancelBookingMutation.mutateAsync({
          functionName: "classes/cancel",
          method: "POST",
          body: {
            booking_id: bookingId,
          },
        });
        // api() resolve o envelope {data,error} sem rejeitar em 4xx/5xx —
        // checar r.error explicitamente (não confiar no try/catch).
        if (r.error) {
          console.warn("Erro ao cancelar aula:", r.error);
          return false;
        }
        return true;
      } catch (err) {
        console.error("Erro ao cancelar aula:", err);
        return false;
      }
    },
    [user, cancelBookingMutation]
  );

  return {
    schedules: data?.schedules ?? [],
    myBookings: data?.bookings ?? [],
    pastBookings: data?.past ?? [],
    hasGym: !!gymId,
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
    bookClass,
    cancelBooking,
  };
}
