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
      .select("*, class_type:class_types(max_capacity, spot_count)")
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

    // Lugar/bike: obrigatório e válido se a aula tem spot_count
    const spotCount: number | null = schedule?.class_type?.spot_count ?? null;
    let spotNumber: number | null = null;
    if (spotCount && spotCount > 0) {
      const reqSpot = Number(body.spot_number);
      if (!Number.isInteger(reqSpot) || reqSpot < 1 || reqSpot > spotCount) {
        return jsonResponse({ error: "Selecione um lugar válido." }, 400);
      }
      const { data: taken, error: takenErr } = await supabase
        .from("class_bookings")
        .select("spot_number")
        .eq("class_schedule_id", class_schedule_id)
        .eq("class_date", class_date)
        .in("status", ["confirmed", "attended"]);
      if (takenErr) {
        return jsonResponse({ error: "Não foi possível verificar o lugar. Tente novamente." }, 503);
      }
      const takenSet = new Set((taken || []).map((t: { spot_number: number | null }) => t.spot_number));
      if (takenSet.has(reqSpot)) {
        return jsonResponse({ error: "Lugar indisponível." }, 409);
      }
      spotNumber = reqSpot;
    }

    const { data: booking, error: bookingErr } = await supabase.from("class_bookings").insert({
      user_id: userId,
      class_schedule_id,
      class_date,
      status: isWaitlist ? "waitlist" : "confirmed",
      waitlist_position: isWaitlist ? (booked || 0) - maxCap + 1 : null,
      spot_number: spotNumber,
    }).select().single();
    if (bookingErr) {
      if ((bookingErr as { code?: string }).code === "23505") {
        // Dois índices únicos parciais: idx_cb_spot_unique (lugar já tomado)
        // e idx_cb_unique (reserva duplicada do mesmo usuário p/ a aula+data).
        const cMsg = (bookingErr as { message?: string }).message || "";
        if (cMsg.includes("idx_cb_spot_unique")) {
          return jsonResponse({ error: "Lugar indisponível." }, 409);
        }
        return jsonResponse({ error: "Você já reservou esta aula." }, 409);
      }
      return jsonResponse({ error: "Não foi possível concluir a reserva." }, 500);
    }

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
    const { error: cancelErr } = await supabase
      .from("class_bookings")
      .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
      .eq("id", booking_id)
      .eq("user_id", userId);

    if (cancelErr) {
      return jsonResponse({ error: "Não foi possível cancelar a reserva." }, 500);
    }

    return jsonResponse({ ok: true });
  }

  // GET /classes/my-bookings
  if (action === "my-bookings" && method === "GET") {
    const today = new Date().toISOString().split("T")[0];
    const sel = `
      *,
      class_schedule:class_schedules(
        *, class_type:class_types(*), gym:gyms(name),
        instructor:profiles(full_name)
      )
    `;

    const { data } = await supabase
      .from("class_bookings")
      .select(sel)
      .eq("user_id", userId)
      .in("status", ["confirmed", "waitlist"])
      .gte("class_date", today)
      .order("class_date");

    const { data: pastRows } = await supabase
      .from("class_bookings")
      .select(sel)
      .eq("user_id", userId)
      .eq("status", "attended")
      .lt("class_date", today)
      .order("class_date", { ascending: false })
      .limit(30);

    const ids = (pastRows || []).map((b: { id: string }) => b.id);
    let ratedSet = new Set<string>();
    if (ids.length > 0) {
      const { data: rated } = await supabase
        .from("class_ratings")
        .select("booking_id")
        .in("booking_id", ids);
      ratedSet = new Set((rated || []).map((r: { booking_id: string }) => r.booking_id));
    }
    const past = (pastRows || []).map((b: { id: string }) => ({
      ...b,
      rated: ratedSet.has(b.id),
    }));

    return jsonResponse({ bookings: data, past });
  }

  // GET /classes/detail?id=<schedule_id>&date=<YYYY-MM-DD>
  if (action === "detail" && method === "GET") {
    const id = ctx.url.searchParams.get("id");
    const date = ctx.url.searchParams.get("date") || "";
    if (!id) return jsonResponse({ error: "id é obrigatório" }, 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return jsonResponse({ error: "date inválida" }, 400);
    }

    const { data: schedule } = await supabase
      .from("class_schedules")
      .select(`
        id, day_of_week, start_time, end_time,
        gym:gyms(id, name),
        instructor:profiles(id, full_name),
        class_type:class_types(id, name, description, duration_minutes, color, spot_count, requires_plan_total, max_capacity)
      `)
      .eq("id", id)
      .single();

    if (!schedule) return jsonResponse({ error: "Aula não encontrada" }, 404);

    const { data: bookings } = await supabase
      .from("class_bookings")
      .select("id, user_id, status, spot_number")
      .eq("class_schedule_id", id)
      .eq("class_date", date)
      .in("status", ["confirmed", "attended"]);

    const taken_spots = (bookings || [])
      .map((b: { spot_number: number | null }) => b.spot_number)
      .filter((n): n is number => typeof n === "number");
    const booked_count = (bookings || []).length;

    // Reserva própria considerando TAMBÉM waitlist (a query acima é só
    // confirmed/attended p/ capacidade+grade; waitlist precisa aparecer
    // p/ o aluno poder cancelar pela tela de detalhe).
    const { data: ownRows } = await supabase
      .from("class_bookings")
      .select("id, status, spot_number")
      .eq("class_schedule_id", id)
      .eq("class_date", date)
      .eq("user_id", userId)
      .in("status", ["confirmed", "attended", "waitlist"])
      .limit(1);
    const mine = ownRows?.[0];
    const user_booking = mine
      ? { id: mine.id, status: mine.status, spot_number: mine.spot_number }
      : null;

    let can_book = true;
    if ((schedule as any).class_type?.requires_plan_total) {
      const { data: sub } = await supabase
        .from("subscriptions")
        .select("plans!inner(special_classes)")
        .eq("user_id", userId)
        .eq("status", "active")
        .single();
      can_book = !!(sub as any)?.plans?.special_classes;
    }

    return jsonResponse({ schedule, booked_count, taken_spots, user_booking, can_book });
  }

  // POST /classes/rate { booking_id, stars, comment? }
  if (action === "rate" && method === "POST") {
    const body = await req.json();
    const { booking_id, stars, comment } = body;
    if (!booking_id) return jsonResponse({ error: "booking_id é obrigatório" }, 400);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return jsonResponse({ error: "stars deve ser 1..5" }, 400);
    }

    const { data: bk } = await supabase
      .from("class_bookings")
      .select("id, user_id, status, class_schedule_id, class_schedules(instructor_id)")
      .eq("id", booking_id)
      .eq("user_id", userId)
      .single();

    if (!bk) return jsonResponse({ error: "Reserva não encontrada" }, 404);
    if (bk.status !== "attended") {
      return jsonResponse({ error: "Só é possível avaliar aulas que você frequentou." }, 403);
    }

    const instructorId = (bk as any).class_schedules?.instructor_id ?? null;
    const { data: rating } = await supabase
      .from("class_ratings")
      .upsert(
        {
          booking_id,
          user_id: userId,
          class_schedule_id: bk.class_schedule_id,
          instructor_id: instructorId,
          stars,
          comment: comment || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "booking_id" },
      )
      .select()
      .single();

    await recordEvent(supabase, {
      p_category: "class",
      p_event_type: "class.rated",
      p_aggregate_type: "class_booking",
      p_aggregate_id: booking_id,
      p_actor_id: userId,
      p_data: { stars },
    });

    return jsonResponse({ rating });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
