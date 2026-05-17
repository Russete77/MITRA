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

function apiMutation<T = unknown>(vars: ApiMutationVars) {
  return api<T>(vars.functionName, {
    method: vars.method,
    body: vars.body,
    params: vars.params,
  });
}

export interface ClassSchedule {
  id: string;
  class_name: string;
  class_color: string | null;
  instructor_name: string;
  gym_name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  max_capacity: number;
  booked_count: number;
  user_booking_status: "confirmed" | "waitlist" | null;
}

export interface MyBooking {
  id: string;
  class_name: string;
  class_date: string;
  start_time: string;
  end_time: string;
  gym_name: string;
  instructor_name: string;
  status: string;
  waitlist_position: number | null;
}

export interface ClassesData {
  schedules: ClassSchedule[];
  myBookings: MyBooking[];
}

export function useClasses() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch, isOffline } = useOfflineQuery<ClassesData>(
    ["classes", user?.id],
    async () => {
      const [schedRes, bookRes] = await Promise.all([
        api<{ schedules: ClassSchedule[] }>("gyms/classes"),
        api<{ bookings: MyBooking[] }>("classes/my-bookings"),
      ]);
      if (schedRes.error) return { data: null, error: schedRes.error };
      return {
        data: {
          schedules: schedRes.data?.schedules ?? [],
          myBookings: bookRes.data?.bookings ?? [],
        },
        error: null,
      };
    },
    {
      enabled: !!user,
      staleTime: 1000 * 60 * 5, // 5 min
      gcTime: 1000 * 60 * 60 * 24, // 24h
    }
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
    async (scheduleId: string, date: Date) => {
      if (!user) return { success: false, error: "Não autenticado" };

      const classDate = date.toISOString().split("T")[0];
      const schedule = data?.schedules.find((s) => s.id === scheduleId);

      if (!schedule) return { success: false, error: "Aula não encontrada" };

      const status = schedule.booked_count >= schedule.max_capacity ? "waitlist" : "confirmed";

      try {
        await bookClassMutation.mutateAsync({
          functionName: "classes/book",
          method: "POST",
          body: {
            class_schedule_id: scheduleId,
            class_date: classDate,
          },
        });
        return { success: true, status };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : "Erro ao agendar" };
      }
    },
    [user, data, bookClassMutation]
  );

  const cancelBooking = useCallback(
    async (bookingId: string) => {
      if (!user) return false;

      try {
        await cancelBookingMutation.mutateAsync({
          functionName: "classes/cancel",
          method: "POST",
          body: {
            booking_id: bookingId,
          },
        });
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
    myBookings: data?.myBookings ?? [],
    loading: isLoading,
    isOffline,
    error,
    refresh: refetch,
    bookClass,
    cancelBooking,
  };
}
