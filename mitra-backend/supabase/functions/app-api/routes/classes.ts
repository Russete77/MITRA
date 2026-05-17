// ============================================================================
// MITRA - Classes Route Handler
// ============================================================================
// Endpoints: POST /classes/{action}, GET /classes/{action}
// ============================================================================

import { jsonResponse, validate, schemas, recordEvent } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleClasses(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, method, req, action } = ctx;

  // POST /classes/book
  if (action === "book" && method === "POST") {
    const body = await req.json();
    const validation = validate(body, schemas.classBook);
    if (!validation.valid) return jsonResponse({ errors: validation.errors }, 400);

    const { class_schedule_id, class_date } = body;

    // Verificar se tem Plano Total
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("plans!inner(special_classes)")
      .eq("user_id", userId)
      .eq("status", "active")
      .single();

    if (!sub?.plans?.special_classes) {
      return jsonResponse({ error: "Aulas especiais requerem Plano Total. Faça upgrade!" }, 403);
    }

    // Verificar vagas
    const { data: schedule } = await supabase
      .from("class_schedules")
      .select("*, class_type:class_types(max_capacity)")
      .eq("id", class_schedule_id)
      .single();

    const { count: booked } = await supabase
      .from("class_bookings")
      .select("id", { count: "exact", head: true })
      .eq("class_schedule_id", class_schedule_id)
      .eq("class_date", class_date)
      .in("status", ["confirmed", "attended"]);

    const maxCap = schedule?.class_type?.max_capacity || 20;
    const isWaitlist = (booked || 0) >= maxCap;

    const { data: booking } = await supabase.from("class_bookings").insert({
      user_id: userId,
      class_schedule_id,
      class_date,
      status: isWaitlist ? "waitlist" : "confirmed",
      waitlist_position: isWaitlist ? (booked || 0) - maxCap + 1 : null,
    }).select().single();

    await recordEvent(supabase, {
      p_category: "class",
      p_event_type: isWaitlist ? "class.waitlisted" : "class.booked",
      p_aggregate_type: "class_booking",
      p_aggregate_id: booking!.id,
      p_actor_id: userId,
      p_data: { class_schedule_id, class_date, waitlist: isWaitlist },
    });

    return jsonResponse({ booking, waitlist: isWaitlist });
  }

  // POST /classes/cancel
  if (action === "cancel" && method === "POST") {
    const body = await req.json();
    if (!body.booking_id) return jsonResponse({ errors: ["booking_id é obrigatório"] }, 400);

    const { booking_id } = body;
    await supabase
      .from("class_bookings")
      .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
      .eq("id", booking_id)
      .eq("user_id", userId);

    return jsonResponse({ ok: true });
  }

  // GET /classes/my-bookings
  if (action === "my-bookings" && method === "GET") {
    const { data } = await supabase
      .from("class_bookings")
      .select(`
        *,
        class_schedule:class_schedules(
          *, class_type:class_types(*), gym:gyms(name),
          instructor:profiles(full_name)
        )
      `)
      .eq("user_id", userId)
      .in("status", ["confirmed", "waitlist"])
      .gte("class_date", new Date().toISOString().split("T")[0])
      .order("class_date");

    return jsonResponse({ bookings: data });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
