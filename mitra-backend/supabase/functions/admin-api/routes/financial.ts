// ============================================================================
// MITRA - Admin API - Financial Route Handler
// ============================================================================
import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleFinancial(ctx: RouteContext): Promise<Response> {
  const { supabase, action, corsOpts } = ctx;

  // GET /financial/pending → lista de pagamentos pendentes/overdue
  if (action === "pending") {
    const { data: payments } = await supabase
      .from("payments")
      .select("id, amount, status, method, due_date, paid_at, user_id, profiles(full_name)")
      .in("status", ["pending", "overdue"])
      .order("due_date");

    const result = (payments || []).map((p: any) => ({
      id: p.id,
      amount: p.amount,
      status: p.status,
      payment_method: p.method,
      due_date: p.due_date,
      paid_at: p.paid_at,
      description: p.profiles?.full_name
        ? `Mensalidade - ${p.profiles.full_name}`
        : "Mensalidade",
    }));

    return jsonResponse(result, 200, corsOpts);
  }

  // GET /financial (action="index") → FinancialOverview
  const now = new Date();
  const days90ago = new Date(now.getTime() - 90 * 86400000).toISOString().split("T")[0];

  // Pagamentos dos últimos 90 dias
  const { data: payments } = await supabase
    .from("payments")
    .select("amount, status, method, due_date, paid_at")
    .gte("due_date", days90ago);

  const allPayments = payments || [];
  const confirmed = allPayments.filter((p: any) => p.status === "confirmed");
  const overdue = allPayments.filter((p: any) => p.status === "overdue");
  const pending = allPayments.filter((p: any) => p.status === "pending");

  const totalReceived = confirmed.reduce((s: number, p: any) => s + p.amount, 0);
  const totalOverdue = overdue.reduce((s: number, p: any) => s + p.amount, 0);
  const totalPending = pending.reduce((s: number, p: any) => s + p.amount, 0);

  // MRR
  const { data: activeSubs } = await supabase
    .from("subscriptions")
    .select("plans(price)")
    .eq("status", "active");

  const mrr = (activeSubs || []).reduce(
    (s: number, sub: any) => s + (sub.plans?.price || 0), 0
  );

  // MRR mês anterior
  const lastMonth = new Date(now);
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  const { data: lastMonthMetrics } = await supabase
    .from("gym_monthly_metrics")
    .select("mrr")
    .eq("year", lastMonth.getFullYear())
    .eq("month", lastMonth.getMonth() + 1);

  const lastMrr = (lastMonthMetrics || []).reduce(
    (s: number, m: any) => s + (m.mrr || 0), 0
  );
  const mrrChange = lastMrr > 0 ? ((mrr - lastMrr) / lastMrr) * 100 : 0;

  // ARPU
  const activeCount = (activeSubs || []).length;
  const arpu = activeCount > 0 ? mrr / activeCount : 0;

  // Churn rate
  const { data: monthMetrics } = await supabase
    .from("gym_monthly_metrics")
    .select("churn_rate")
    .eq("year", now.getFullYear())
    .eq("month", now.getMonth() + 1);

  const churnRate = (monthMetrics || []).length > 0
    ? (monthMetrics || []).reduce((s: number, m: any) => s + (m.churn_rate || 0), 0) / (monthMetrics || []).length
    : 0;

  // Por método de pagamento
  const methodMap: Record<string, { total: number; count: number }> = {};
  for (const p of confirmed) {
    const m = (p as any).method || "other";
    if (!methodMap[m]) methodMap[m] = { total: 0, count: 0 };
    methodMap[m].total += (p as any).amount;
    methodMap[m].count++;
  }
  const byMethod = Object.entries(methodMap).map(([method, data]) => ({
    method, total: data.total, count: data.count,
  }));

  // Receita diária
  const dailyMap: Record<string, number> = {};
  for (const p of confirmed) {
    const d = (p as any).paid_at || (p as any).due_date;
    if (d) {
      const dateStr = typeof d === "string" ? d.split("T")[0] : d;
      dailyMap[dateStr] = (dailyMap[dateStr] || 0) + (p as any).amount;
    }
  }
  const dailyRevenue = Object.entries(dailyMap)
    .map(([date, amount]) => ({ date, amount }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return jsonResponse({
    mrr,
    mrr_change: mrrChange,
    total_received_90d: totalReceived,
    total_pending: totalPending,
    total_overdue: totalOverdue,
    churn_rate: churnRate,
    arpu,
    by_method: byMethod,
    daily_revenue: dailyRevenue,
  }, 200, corsOpts);
}
