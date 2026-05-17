// ============================================================================
// MITRA - Calculate Metrics (Cron Edge Function)
// ============================================================================
// Calcula métricas diárias e mensais para dashboard e analytics
// Chamado via pg_cron: diário 23:55, mensal dia 1 00:30
// ============================================================================

import { serve } from "std/http/server";
import {
  createServiceClient,
  handleCorsOptions,
  jsonResponse,
  recordEvent,
  captureException,
  handleHealthCheck,
  requireServiceAuth,
} from "../_shared/mod.ts";

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return handleCorsOptions(req, "internal");
  }

  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  // Internal-only: cron / server-to-server credentials required
  const authError = requireServiceAuth(req);
  if (authError) return authError;

  const supabase = createServiceClient();

  try {
    const { type = "daily" } = await req.json().catch(() => ({ type: "daily" }));

    if (type === "daily") {
      return jsonResponse(await calculateDailyMetrics(supabase));
    }

    if (type === "monthly") {
      return jsonResponse(await calculateMonthlyMetrics(supabase));
    }

    if (type === "user-daily") {
      return jsonResponse(await calculateUserDailyMetrics(supabase));
    }

    return jsonResponse({ error: "Invalid type" }, 400);
  } catch (error) {
    console.error("[Calculate Metrics] Erro:", error);
    await captureException(error, { functionName: "calculate-metrics" });
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════
// MÉTRICAS DIÁRIAS POR ACADEMIA
// ═══════════════════════════════════════════════════════════════
async function calculateDailyMetrics(supabase: any) {
  const today = new Date();
  const dateStr = today.toISOString().split("T")[0];
  const dayStart = `${dateStr}T00:00:00`;
  const dayEnd = `${dateStr}T23:59:59`;

  // Buscar todas as academias ativas
  const { data: gyms } = await supabase
    .from("gyms")
    .select("id, name, capacity")
    .eq("is_active", true);

  const results = [];

  for (const gym of gyms || []) {
    // Check-ins do dia
    const { count: totalCheckins } = await supabase
      .from("check_ins")
      .select("id", { count: "exact", head: true })
      .eq("gym_id", gym.id)
      .gte("checked_in_at", dayStart)
      .lte("checked_in_at", dayEnd);

    // Check-ins únicos (distinct users)
    const { data: uniqueCheckins } = await supabase
      .from("check_ins")
      .select("user_id")
      .eq("gym_id", gym.id)
      .gte("checked_in_at", dayStart)
      .lte("checked_in_at", dayEnd);

    const uniqueUsers = new Set((uniqueCheckins || []).map((c: any) => c.user_id)).size;

    // Duração média dos treinos
    const { data: durData } = await supabase
      .from("check_ins")
      .select("duration_minutes")
      .eq("gym_id", gym.id)
      .gte("checked_in_at", dayStart)
      .lte("checked_in_at", dayEnd)
      .not("duration_minutes", "is", null);

    const avgDuration = durData && durData.length > 0
      ? Math.round(durData.reduce((s: number, d: any) => s + d.duration_minutes, 0) / durData.length)
      : 0;

    // Pico de ocupação (max current_occupancy registrado - simplificado)
    // Na prática, pegamos o máximo de check-ins simultâneos por hora
    const { data: hourlyCheckins } = await supabase
      .from("check_ins")
      .select("checked_in_at")
      .eq("gym_id", gym.id)
      .gte("checked_in_at", dayStart)
      .lte("checked_in_at", dayEnd);

    const hourCounts: Record<number, number> = {};
    for (const ci of hourlyCheckins || []) {
      const hour = new Date(ci.checked_in_at).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }
    const peakOccupancy = Math.max(0, ...Object.values(hourCounts));
    const peakHour = Object.entries(hourCounts).reduce(
      (max, [h, c]) => c > max[1] ? [parseInt(h), c] : max,
      [0, 0]
    )[0];

    // Novos membros do dia (assinaturas criadas)
    const { count: newMembers } = await supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("home_gym_id", gym.id)
      .gte("created_at", dayStart)
      .lte("created_at", dayEnd);

    // Receita do dia (pagamentos confirmados, filtrados por academia via subscription)
    const { data: dayPayments } = await supabase
      .from("payments")
      .select("amount, subscriptions!inner(home_gym_id)")
      .eq("status", "confirmed")
      .eq("subscriptions.home_gym_id", gym.id)
      .gte("paid_at", dayStart)
      .lte("paid_at", dayEnd);

    const revenue = (dayPayments || []).reduce((s: number, p: any) => s + p.amount, 0);

    // Upsert na tabela de métricas diárias (colunas conforme schema 00001)
    const metrics = {
      gym_id: gym.id,
      date: dateStr,
      total_checkins: totalCheckins || 0,
      unique_visitors: uniqueUsers,
      avg_duration_minutes: avgDuration,
      peak_occupancy: peakOccupancy,
      peak_hour: peakHour,
      new_enrollments: newMembers || 0,
      revenue,
    };

    const { error } = await supabase
      .from("gym_daily_metrics")
      .upsert(metrics, { onConflict: "gym_id,date" });

    if (error) console.error(`[Metrics] Erro gym ${gym.name}:`, error);
    results.push({ gym: gym.name, ...metrics });
  }

  // Registrar evento
  await recordEvent(supabase, {
    category: "system",
    eventType: "daily_metrics_calculated",
    aggregateType: "system",
    aggregateId: "metrics",
    data: { date: dateStr, gyms_processed: results.length },
  });

  return { success: true, date: dateStr, metrics: results };
}

// ═══════════════════════════════════════════════════════════════
// MÉTRICAS MENSAIS POR ACADEMIA
// ═══════════════════════════════════════════════════════════════
async function calculateMonthlyMetrics(supabase: any) {
  const now = new Date();
  // Calcular mês anterior
  const targetDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const year = targetDate.getFullYear();
  const month = targetDate.getMonth() + 1;
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const monthEnd = new Date(year, month, 0).toISOString().split("T")[0];

  const { data: gyms } = await supabase
    .from("gyms")
    .select("id, name")
    .eq("is_active", true);

  const results = [];

  for (const gym of gyms || []) {
    // Agregar daily metrics do mês
    const { data: dailyData } = await supabase
      .from("gym_daily_metrics")
      .select("*")
      .eq("gym_id", gym.id)
      .gte("date", monthStart)
      .lte("date", monthEnd);

    const totalCheckins = (dailyData || []).reduce((s: number, d: any) => s + d.total_checkins, 0);
    const totalRevenue = (dailyData || []).reduce((s: number, d: any) => s + (d.revenue || 0), 0);

    // Membros ativos no final do mês
    const { count: activeMembers } = await supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("home_gym_id", gym.id)
      .eq("status", "active");

    // Novos membros no mês
    const { count: newMembers } = await supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("home_gym_id", gym.id)
      .gte("created_at", `${monthStart}T00:00:00`)
      .lte("created_at", `${monthEnd}T23:59:59`);

    // Cancelamentos no mês
    const { count: cancelled } = await supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("home_gym_id", gym.id)
      .eq("status", "cancelled")
      .gte("cancelled_at", `${monthStart}T00:00:00`)
      .lte("cancelled_at", `${monthEnd}T23:59:59`);

    // Churn rate
    const prevActive = (activeMembers || 0) + (cancelled || 0) - (newMembers || 0);
    const churnRate = prevActive > 0 ? Math.round(((cancelled || 0) / prevActive) * 100 * 100) / 100 : 0;

    // MRR da unidade
    const { data: mrrData } = await supabase
      .from("subscriptions")
      .select("plans(price)")
      .eq("home_gym_id", gym.id)
      .eq("status", "active");

    const mrr = (mrrData || []).reduce((s: number, sub: any) => s + (sub.plans?.price || 0), 0);

    // Enrollment facial
    const { count: enrolledCount } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("face_enrolled", true)
      .eq("role", "student");

    const enrollmentRate = activeMembers ? Math.round(((enrolledCount || 0) / activeMembers) * 100) : 0;

    const metrics = {
      gym_id: gym.id,
      year,
      month,
      total_checkins: totalCheckins,
      new_members: newMembers || 0,
      cancelled_members: cancelled || 0,
      churn_rate: churnRate,
      mrr,
      revenue: totalRevenue,
      enrollment_rate: enrollmentRate,
    };

    const { error } = await supabase
      .from("gym_monthly_metrics")
      .upsert(metrics, { onConflict: "gym_id,year,month" });

    if (error) console.error(`[Monthly Metrics] Erro gym ${gym.name}:`, error);
    results.push({ gym: gym.name, ...metrics });
  }

  await recordEvent(supabase, {
    category: "system",
    eventType: "monthly_metrics_calculated",
    aggregateType: "system",
    aggregateId: "metrics",
    data: { year, month, gyms_processed: results.length },
  });

  return { success: true, year, month, metrics: results };
}

// ═══════════════════════════════════════════════════════════════
// MÉTRICAS DIÁRIAS POR USUÁRIO
// ═══════════════════════════════════════════════════════════════
async function calculateUserDailyMetrics(supabase: any) {
  const today = new Date().toISOString().split("T")[0];
  const dayStart = `${today}T00:00:00`;
  const dayEnd = `${today}T23:59:59`;

  // Buscar todos os check-ins do dia agrupados por user
  const { data: checkins } = await supabase
    .from("check_ins")
    .select("user_id, duration_minutes, gym_id")
    .gte("checked_in_at", dayStart)
    .lte("checked_in_at", dayEnd);

  if (!checkins || checkins.length === 0) {
    return { success: true, date: today, users_processed: 0 };
  }

  // Agrupar por user
  const userMap: Record<string, { checkins: number; totalDuration: number; gymId: string }> = {};
  for (const ci of checkins) {
    if (!userMap[ci.user_id]) {
      userMap[ci.user_id] = { checkins: 0, totalDuration: 0, gymId: ci.gym_id };
    }
    userMap[ci.user_id].checkins++;
    userMap[ci.user_id].totalDuration += ci.duration_minutes || 0;
  }

  // Buscar workout sessions do dia (colunas conforme schema 00001)
  const { data: sessions } = await supabase
    .from("workout_sessions")
    .select("user_id, duration_minutes, exercises_completed")
    .gte("started_at", dayStart)
    .lte("started_at", dayEnd);

  const sessionMap: Record<
    string,
    { count: number; duration: number; exercises: number }
  > = {};
  for (const s of sessions || []) {
    if (!sessionMap[s.user_id]) {
      sessionMap[s.user_id] = { count: 0, duration: 0, exercises: 0 };
    }
    sessionMap[s.user_id].count += 1;
    sessionMap[s.user_id].duration += s.duration_minutes || 0;
    sessionMap[s.user_id].exercises += s.exercises_completed || 0;
  }

  // Upsert métricas (colunas conforme schema 00001: user_daily_metrics)
  const inserts = Object.entries(userMap).map(([userId, data]) => ({
    user_id: userId,
    date: today,
    checkins: data.checkins,
    workout_sessions: sessionMap[userId]?.count || 0,
    workout_duration_minutes: sessionMap[userId]?.duration || 0,
    exercises_completed: sessionMap[userId]?.exercises || 0,
  }));

  if (inserts.length > 0) {
    const { error } = await supabase
      .from("user_daily_metrics")
      .upsert(inserts, { onConflict: "user_id,date" });

    if (error) console.error("[User Metrics] Erro:", error);
  }

  return { success: true, date: today, users_processed: inserts.length };
}
