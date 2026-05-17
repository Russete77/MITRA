// ============================================================================
// MITRA - Admin API - Dashboard Route Handler
// ============================================================================
// KPIs and overview metrics for admin dashboard.
// ============================================================================

import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleDashboard(ctx: RouteContext): Promise<Response> {
  const { supabase, corsOpts } = ctx;

  // KPIs principais
  const today = new Date().toISOString().split("T")[0];
  const monthStart = new Date();
  monthStart.setDate(1);
  const lastMonthStart = new Date();
  lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);
  lastMonthStart.setDate(1);

  // Alunos ativos
  const { count: activeMembers } = await supabase
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("status", "active");

  // MRR
  const { data: mrrData } = await supabase
    .from("subscriptions")
    .select("plans(price)")
    .eq("status", "active");
  const mrr = (mrrData || []).reduce((sum: number, s: any) => sum + (s.plans?.price || 0), 0);

  // Check-ins hoje
  const { count: todayCheckins } = await supabase
    .from("check_ins")
    .select("id", { count: "exact", head: true })
    .gte("checked_in_at", `${today}T00:00:00`);

  // Churn este mês
  const { count: cancelledThisMonth } = await supabase
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("status", "cancelled")
    .gte("cancelled_at", monthStart.toISOString());

  // Ocupação por unidade
  const { data: gyms } = await supabase
    .from("gyms")
    .select("id, name, slug, current_occupancy, capacity, controlid_status")
    .eq("is_active", true);

  // Dispositivos Control iD
  const { data: devices } = await supabase
    .from("controlid_devices")
    .select("id, gym_id, status, firmware_version, last_heartbeat, users_count")
    .order("gym_id");

  // Pagamentos pendentes
  const { count: pendingPayments } = await supabase
    .from("payments")
    .select("id", { count: "exact", head: true })
    .in("status", ["pending", "overdue"]);

  // Enrollment facial
  const { count: enrolledCount } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("face_enrolled", true)
    .eq("role", "student");

  return jsonResponse(
    {
      kpis: {
        active_members: activeMembers || 0,
        mrr,
        today_checkins: todayCheckins || 0,
        churn_this_month: cancelledThisMonth || 0,
        pending_payments: pendingPayments || 0,
        enrollment_rate: activeMembers ? Math.round(((enrolledCount || 0) / activeMembers) * 100) : 0,
      },
      gyms: (gyms || []).map((g: any) => ({
        ...g,
        occupancy_pct: g.capacity > 0 ? Math.round((g.current_occupancy / g.capacity) * 100) : 0,
      })),
      devices,
    },
    200,
    corsOpts
  );
}
