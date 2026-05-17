// ============================================================================
// MITRA - Subscriptions Route Handler
// ============================================================================
// Endpoints: GET /subscriptions/{action}, POST /subscriptions/{action}
// ============================================================================

import { jsonResponse, validate, schemas, recordEvent } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleSubscriptions(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, method, req, action } = ctx;

  // GET /subscriptions/current
  if (action === "current" && method === "GET") {
    const { data } = await supabase
      .from("subscriptions")
      .select("*, plans(*), home_gym:gyms(id, name, slug, address)")
      .eq("user_id", userId)
      .eq("status", "active")
      .single();
    return jsonResponse({ subscription: data });
  }

  // GET /subscriptions/history
  if (action === "history" && method === "GET") {
    const { data } = await supabase
      .from("subscriptions")
      .select("*, plans(name, slug, price)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return jsonResponse({ subscriptions: data });
  }

  // POST /subscriptions/upgrade
  if (action === "upgrade" && method === "POST") {
    const body = await req.json();
    const validation = validate(body, schemas.subscriptionUpgrade);
    if (!validation.valid) return jsonResponse({ errors: validation.errors }, 400);

    const { to_plan_id } = body;
    const { data: currentSub } = await supabase
      .from("subscriptions")
      .select("*, plans(*)")
      .eq("user_id", userId)
      .eq("status", "active")
      .single();

    if (!currentSub) return jsonResponse({ error: "Sem assinatura ativa" }, 400);

    // Atualizar plano
    await supabase
      .from("subscriptions")
      .update({ plan_id: to_plan_id })
      .eq("id", currentSub.id);

    // Registrar mudança
    await supabase.from("subscription_changes").insert({
      subscription_id: currentSub.id,
      change_type: "upgrade",
      from_plan_id: currentSub.plan_id,
      to_plan_id,
      from_status: "active",
      to_status: "active",
      changed_by: userId,
    });

    await recordEvent(supabase, {
      p_category: "subscription",
      p_event_type: "subscription.upgraded",
      p_aggregate_type: "subscription",
      p_aggregate_id: currentSub.id,
      p_actor_id: userId,
      p_data: { from_plan: currentSub.plans.slug, to_plan_id },
    });

    return jsonResponse({ ok: true });
  }

  // POST /subscriptions/cancel
  if (action === "cancel" && method === "POST") {
    const body = await req.json();
    const validation = validate(body, schemas.subscriptionCancel);
    if (!validation.valid) return jsonResponse({ errors: validation.errors }, 400);

    const { reason } = body;
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("user_id", userId)
      .eq("status", "active")
      .single();

    if (!sub) return jsonResponse({ error: "Sem assinatura ativa" }, 400);

    await supabase.from("subscriptions").update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: reason,
    }).eq("id", sub.id);

    await supabase.from("subscription_changes").insert({
      subscription_id: sub.id,
      change_type: "cancel",
      from_status: "active",
      to_status: "cancelled",
      reason,
      changed_by: userId,
    });

    await recordEvent(supabase, {
      p_category: "subscription",
      p_event_type: "subscription.cancelled",
      p_aggregate_type: "subscription",
      p_aggregate_id: sub.id,
      p_actor_id: userId,
      p_data: { reason },
    });

    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
