// ============================================================================
// MITRA - Admin API - Analytics Route Handler
// ============================================================================
import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

const DEFAULT_DAYS = 30;

export async function handleAnalytics(ctx: RouteContext): Promise<Response> {
  const { supabase, url, action, corsOpts } = ctx;

  // GET /analytics/gyms → lista de academias para o dropdown de filtro
  if (action === "gyms") {
    const { data: gyms } = await supabase
      .from("gyms")
      .select("id, name, slug, current_occupancy, capacity, controlid_status")
      .eq("is_active", true)
      .order("name");

    const result = (gyms || []).map((g: any) => ({
      ...g,
      occupancy_pct: g.capacity > 0 ? Math.round((g.current_occupancy / g.capacity) * 100) : 0,
    }));

    return jsonResponse(result, 200, corsOpts);
  }

  // GET /analytics/occupancy-predictions
  if (action === "occupancy-predictions") {
    const { data } = await supabase
      .from("occupancy_predictions")
      .select("*")
      .order("gym_name")
      .order("day_of_week")
      .order("hour");

    return jsonResponse(data ?? [], 200, corsOpts);
  }

  // GET /analytics (action="index") → tudo junto: summary + checkins_by_hour + daily + monthly
  const gymId = url.searchParams.get("gym_id");
  const days = parseInt(url.searchParams.get("days") || String(DEFAULT_DAYS));
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const sinceDate = since.split("T")[0];

  // Check-ins raw para agrupar por hora e calcular summary
  let checkinQuery = supabase
    .from("check_ins")
    .select("checked_in_at, checked_out_at, duration_minutes, user_id")
    .gte("checked_in_at", since);
  if (gymId) checkinQuery = checkinQuery.eq("gym_id", gymId);
  const { data: checkins } = await checkinQuery;

  const allCheckins = checkins || [];

  // Checkins por hora
  const hourMap: Record<number, number> = {};
  for (let i = 0; i < 24; i++) hourMap[i] = 0;
  for (const ci of allCheckins) {
    const hour = new Date(ci.checked_in_at).getHours();
    hourMap[hour]++;
  }
  const checkinsByHour = Object.entries(hourMap).map(([h, c]) => ({
    hour: parseInt(h), count: c,
  }));

  // Summary
  const uniqueUsers = new Set(allCheckins.map((c: any) => c.user_id)).size;
  const durations = allCheckins
    .map((c: any) => c.duration_minutes)
    .filter((d: any) => d != null && d > 0);
  const avgDuration = durations.length > 0
    ? Math.round(durations.reduce((s: number, d: number) => s + d, 0) / durations.length)
    : 0;
  const peakHour = checkinsByHour.reduce(
    (max, curr) => (curr.count > max.count ? curr : max),
    { hour: 0, count: 0 }
  ).hour;

  // Daily metrics
  let dailyQuery = supabase
    .from("gym_daily_metrics")
    .select("date, total_checkins, unique_visitors, avg_duration_minutes")
    .gte("date", sinceDate)
    .order("date");
  if (gymId) dailyQuery = dailyQuery.eq("gym_id", gymId);
  const { data: dailyRaw } = await dailyQuery;

  // Agrupar por data (soma de todas as gyms se não filtrado)
  const dailyMap: Record<string, { checkins: number; unique_users: number; avg_duration: number; count: number }> = {};
  for (const d of dailyRaw || []) {
    const key = (d as any).date;
    if (!dailyMap[key]) dailyMap[key] = { checkins: 0, unique_users: 0, avg_duration: 0, count: 0 };
    dailyMap[key].checkins += (d as any).total_checkins || 0;
    dailyMap[key].unique_users += (d as any).unique_visitors || 0;
    dailyMap[key].avg_duration += (d as any).avg_duration_minutes || 0;
    dailyMap[key].count++;
  }
  const dailyMetrics = Object.entries(dailyMap)
    .map(([date, v]) => ({
      date,
      checkins: v.checkins,
      unique_users: v.unique_users,
      avg_duration: v.count > 0 ? Math.round(v.avg_duration / v.count) : 0,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Monthly metrics
  const year = new Date().getFullYear();
  let monthlyQuery = supabase
    .from("gym_monthly_metrics")
    .select("month, new_members, cancelled_members, revenue, total_checkins")
    .eq("year", year)
    .order("month");
  if (gymId) monthlyQuery = monthlyQuery.eq("gym_id", gymId);
  const { data: monthlyRaw } = await monthlyQuery;

  const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const monthlyMap: Record<number, { new_members: number; cancelled: number; revenue: number; checkins: number }> = {};
  for (const m of monthlyRaw || []) {
    const key = (m as any).month;
    if (!monthlyMap[key]) monthlyMap[key] = { new_members: 0, cancelled: 0, revenue: 0, checkins: 0 };
    monthlyMap[key].new_members += (m as any).new_members || 0;
    monthlyMap[key].cancelled += (m as any).cancelled_members || 0;
    monthlyMap[key].revenue += (m as any).revenue || 0;
    monthlyMap[key].checkins += (m as any).total_checkins || 0;
  }
  const monthlyMetrics = Object.entries(monthlyMap)
    .map(([month, v]) => ({
      month: monthNames[parseInt(month) - 1] || month,
      new_members: v.new_members,
      cancelled: v.cancelled,
      revenue: v.revenue,
      checkins: v.checkins,
    }))
    .sort((a, b) => monthNames.indexOf(a.month) - monthNames.indexOf(b.month));

  return jsonResponse({
    summary: {
      total_checkins_30d: allCheckins.length,
      unique_users_30d: uniqueUsers,
      avg_duration_30d: avgDuration,
      peak_hour: peakHour,
    },
    checkins_by_hour: checkinsByHour,
    daily_metrics: dailyMetrics,
    monthly_metrics: monthlyMetrics,
  }, 200, corsOpts);
}
