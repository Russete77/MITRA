// ============================================================================
// MITRA - Check-ins Route Handler
// ============================================================================
// Endpoints: GET /checkins/{action}
// ============================================================================

import { jsonResponse, DEFAULT_PAGE_SIZE_APP } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleCheckins(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, url, method, action } = ctx;

  // GET /checkins or GET /checkins/history
  if ((action === "index" || action === "history") && method === "GET") {
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = parseInt(url.searchParams.get("limit") || String(DEFAULT_PAGE_SIZE_APP));
    const offset = (page - 1) * limit;

    const { data, count } = await supabase
      .from("check_ins")
      .select("*, gym:gyms(id, name, slug)", { count: "exact" })
      .eq("user_id", userId)
      .order("checked_in_at", { ascending: false })
      .range(offset, offset + limit - 1);

    return jsonResponse({ checkins: data, total: count, page, limit });
  }

  // GET /checkins/today
  if (action === "today" && method === "GET") {
    const today = new Date().toISOString().split("T")[0];
    const { data } = await supabase
      .from("check_ins")
      .select("*, gym:gyms(id, name)")
      .eq("user_id", userId)
      .gte("checked_in_at", `${today}T00:00:00`)
      .order("checked_in_at", { ascending: false });

    return jsonResponse({ checkins: data || [] });
  }

  // GET /checkins/stats
  if (action === "stats" && method === "GET") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("total_checkins, current_streak, longest_streak, last_checkin_at")
      .eq("id", userId)
      .single();

    // Check-ins esta semana
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const { count: weekCheckins } = await supabase
      .from("check_ins")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("checked_in_at", weekStart.toISOString());

    // Check-ins este mês
    const monthStart = new Date();
    monthStart.setDate(1);
    const { count: monthCheckins } = await supabase
      .from("check_ins")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("checked_in_at", monthStart.toISOString());

    return jsonResponse({
      total: profile?.total_checkins || 0,
      current_streak: profile?.current_streak || 0,
      longest_streak: profile?.longest_streak || 0,
      last_checkin: profile?.last_checkin_at,
      this_week: weekCheckins || 0,
      this_month: monthCheckins || 0,
    });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
