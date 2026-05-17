// ============================================================================
// MITRA - Admin API - Churn & Retention Route Handler
// ============================================================================
import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleChurn(ctx: RouteContext): Promise<Response> {
  const { supabase, method, req, corsOpts, action, subAction, userId } = ctx;

  // GET /churn/overview
  if (action === "overview") {
    // Fetch from churn_risk_scores materialized view
    const { data: riskData } = await supabase
      .from("churn_risk_scores")
      .select("*")
      .order("churn_score", { ascending: false });

    const members = riskData ?? [];
    const atRisk = members.filter((m: any) => m.churn_score >= 50);
    const highRisk = members.filter((m: any) => m.churn_score >= 75);
    const avgScore = members.length > 0
      ? Math.round(members.reduce((sum: number, m: any) => sum + m.churn_score, 0) / members.length)
      : 0;

    // Count churned this month
    const firstOfMonth = new Date();
    firstOfMonth.setDate(1);
    firstOfMonth.setHours(0, 0, 0, 0);
    const { count: churned } = await supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("status", "cancelled")
      .gte("cancelled_at", firstOfMonth.toISOString());

    // Map risk members for frontend
    const riskMembers = atRisk.map((m: any) => ({
      user_id: m.user_id,
      full_name: m.full_name,
      plan_name: m.subscription_status === "active" ? "Ativo" : m.subscription_status,
      last_checkin_at: m.last_checkin_at,
      days_since_last_checkin: m.days_since_last_checkin,
      churn_score: m.churn_score,
    }));

    return jsonResponse({
      at_risk_count: atRisk.length,
      high_risk_count: highRisk.length,
      churned_count: churned ?? 0,
      avg_score: avgScore,
      risk_members: riskMembers,
    }, 200, corsOpts);
  }

  // GET /churn/campaigns
  if (action === "campaigns" && method === "GET") {
    const { data } = await supabase
      .from("churn_campaigns")
      .select("*")
      .order("created_at", { ascending: false });

    return jsonResponse(data ?? [], 200, corsOpts);
  }

  // POST /churn/campaigns
  if (action === "campaigns" && method === "POST") {
    const body = await req.json();
    const { name, message_title, message_body, risk_score_min, risk_score_max, offer_type, offer_value } = body;

    const { data, error } = await supabase
      .from("churn_campaigns")
      .insert({
        name,
        trigger_type: "manual",
        message_title,
        message_body,
        risk_score_min: risk_score_min ?? 50,
        risk_score_max: risk_score_max ?? 100,
        offer_type: offer_type || null,
        offer_value: offer_value || null,
        status: "draft",
        created_by: userId,
      })
      .select("id")
      .single();

    if (error) return jsonResponse({ error: error.message }, 400, corsOpts);
    return jsonResponse({ ok: true, campaign_id: data?.id }, 200, corsOpts);
  }

  // POST /churn/campaigns/{id}/send
  if (action !== "overview" && action !== "campaigns" && subAction === "send" && method === "POST") {
    const campaignId = action;

    // Populate targets using RPC
    const { data: count, error } = await supabase.rpc("populate_campaign_targets", {
      p_campaign_id: campaignId,
    });

    if (error) return jsonResponse({ error: error.message }, 400, corsOpts);

    // Update campaign status to active
    await supabase
      .from("churn_campaigns")
      .update({ status: "active" })
      .eq("id", campaignId);

    // Send notifications to all targets
    const { data: targets } = await supabase
      .from("churn_campaign_targets")
      .select("user_id")
      .eq("campaign_id", campaignId)
      .eq("status", "pending");

    const { data: campaign } = await supabase
      .from("churn_campaigns")
      .select("message_title, message_body")
      .eq("id", campaignId)
      .single();

    if (campaign && targets) {
      const notifications = targets.map((t: any) => ({
        user_id: t.user_id,
        title: campaign.message_title,
        body: campaign.message_body,
        type: "churn_campaign",
        data: { campaign_id: campaignId },
        sent_via: ["push"],
      }));

      if (notifications.length > 0) {
        await supabase.from("notifications").insert(notifications);
      }

      // Mark as sent
      await supabase
        .from("churn_campaign_targets")
        .update({ status: "sent", sent_at: new Date().toISOString() })
        .eq("campaign_id", campaignId)
        .eq("status", "pending");
    }

    return jsonResponse({ ok: true, targets_added: count ?? 0 }, 200, corsOpts);
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}
