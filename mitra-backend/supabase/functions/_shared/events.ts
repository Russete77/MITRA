// ============================================================================
// MITRA - Event Recording (TD-013)
// ============================================================================
// Padroniza o registro de eventos. Sempre usa rpc('record_event').
// Elimina inserts diretos na tabela events.
// ============================================================================

import { SupabaseClient } from "./supabase.ts";

export type EventCategory =
  | "access"
  | "subscription"
  | "payment"
  | "workout"
  | "class"
  | "admin"
  | "system"
  | "controlid";

export interface RecordEventParams {
  category: EventCategory;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  actorId?: string | null;
  data?: Record<string, unknown>;
  gymId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Registra um evento via rpc('record_event').
 * Trata erros silenciosamente para não interromper o fluxo principal.
 */
export async function recordEvent(
  supabase: SupabaseClient,
  params: RecordEventParams,
): Promise<void> {
  try {
    const { error } = await supabase.rpc("record_event", {
      p_category: params.category,
      p_event_type: params.eventType,
      p_aggregate_type: params.aggregateType,
      p_aggregate_id: params.aggregateId,
      p_actor_id: params.actorId ?? null,
      p_data: params.data ?? {},
      p_gym_id: params.gymId ?? null,
    });

    if (error) {
      console.error(`[Events] Erro ao registrar evento ${params.eventType}:`, error);
    }
  } catch (err) {
    console.error(`[Events] Exceção ao registrar evento ${params.eventType}:`, err);
  }
}
