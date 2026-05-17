// ============================================================================
// MITRA — AI Alerts Cron Job
// ============================================================================
// Runs periodically to generate proactive AI alerts for instructors:
//   - Student stagnation (no load increase in 3+ weeks)
//   - Plan expiring soon (< 1 week left in cycle)
//   - Low adherence (< 2 sessions/week for 2+ weeks)
//   - Volume drop (significant decrease in weekly volume)
//   - PR achievements (celebrate student wins)
// Schedule: Every 6 hours via pg_cron or Supabase scheduled function
// ============================================================================

import { serve } from "std/http/server";
import { createServiceClient, captureException, requireServiceAuth } from "../_shared/mod.ts";

serve(async (req: Request) => {
  // Internal-only: cron / server-to-server credentials required
  const authError = requireServiceAuth(req);
  if (authError) return authError;

  const supabase = createServiceClient();
  const now = new Date();
  const alerts: any[] = [];

  try {
    // Get all active plans with their students and instructors
    const { data: activePlans } = await supabase
      .from("workout_plans")
      .select(`
        id, user_id, instructor_id, organization_id, title, periodization,
        cycle_weeks, current_week, starts_at, expires_at
      `)
      .eq("status", "active");

    if (!activePlans?.length) {
      return new Response(JSON.stringify({ ok: true, alerts_created: 0 }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const studentIds = [...new Set(activePlans.map((p) => p.user_id))];

    // ── 1. Plan Expiring Soon ──────────────────────────────────────────
    for (const plan of activePlans) {
      if (plan.current_week >= plan.cycle_weeks - 1) {
        // Check if alert already exists recently
        const { data: existing } = await supabase
          .from("ai_alerts")
          .select("id")
          .eq("student_id", plan.user_id)
          .eq("alert_type", "plan_expiring")
          .gte("created_at", new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString())
          .limit(1);

        if (!existing?.length) {
          alerts.push({
            organization_id: plan.organization_id,
            instructor_id: plan.instructor_id,
            student_id: plan.user_id,
            alert_type: "plan_expiring",
            title: "Plano expirando",
            message: `O plano "${plan.title}" está na semana ${plan.current_week}/${plan.cycle_weeks}. Considere renovar ou criar um novo plano.`,
            data: { plan_id: plan.id, current_week: plan.current_week, cycle_weeks: plan.cycle_weeks },
            severity: "warning",
          });
        }
      }
    }

    // ── 2. Low Adherence (< 2 sessions/week for 2+ weeks) ─────────────
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    for (const studentId of studentIds) {
      const { data: sessions } = await supabase
        .from("workout_sessions")
        .select("id, started_at")
        .eq("user_id", studentId)
        .gte("started_at", twoWeeksAgo.toISOString());

      const sessionCount = sessions?.length || 0;

      if (sessionCount < 4) { // Less than 2/week average over 2 weeks
        const plan = activePlans.find((p) => p.user_id === studentId);
        if (!plan) continue;

        const { data: existing } = await supabase
          .from("ai_alerts")
          .select("id")
          .eq("student_id", studentId)
          .eq("alert_type", "low_adherence")
          .gte("created_at", new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString())
          .limit(1);

        if (!existing?.length) {
          alerts.push({
            organization_id: plan.organization_id,
            instructor_id: plan.instructor_id,
            student_id: studentId,
            alert_type: "low_adherence",
            title: "Frequência baixa",
            message: `O aluno teve apenas ${sessionCount} sessões nas últimas 2 semanas. Considere entrar em contato.`,
            data: { sessions_2w: sessionCount },
            severity: sessionCount === 0 ? "critical" : "warning",
          });
        }
      }
    }

    // ── 3. Stagnation Detection ────────────────────────────────────────
    const threeWeeksAgo = new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000);

    for (const studentId of studentIds) {
      const { data: loadHistory } = await supabase
        .from("exercise_load_history")
        .select("exercise_id, load_kg, performed_at")
        .eq("user_id", studentId)
        .gte("performed_at", threeWeeksAgo.toISOString())
        .order("performed_at", { ascending: true });

      if (!loadHistory?.length) continue;

      // Group by exercise and check for progression
      const byExercise: Record<string, number[]> = {};
      for (const entry of loadHistory) {
        if (!entry.load_kg) continue;
        if (!byExercise[entry.exercise_id]) byExercise[entry.exercise_id] = [];
        byExercise[entry.exercise_id].push(entry.load_kg);
      }

      let stagnantExercises = 0;
      let totalTracked = 0;

      for (const [, loads] of Object.entries(byExercise)) {
        if (loads.length < 3) continue;
        totalTracked++;
        const maxLoad = Math.max(...loads);
        const recentMax = Math.max(...loads.slice(-3));
        if (recentMax <= maxLoad * 0.98) { // No meaningful increase
          stagnantExercises++;
        }
      }

      if (totalTracked > 0 && stagnantExercises / totalTracked > 0.7) {
        const plan = activePlans.find((p) => p.user_id === studentId);
        if (!plan) continue;

        const { data: existing } = await supabase
          .from("ai_alerts")
          .select("id")
          .eq("student_id", studentId)
          .eq("alert_type", "stagnation")
          .gte("created_at", new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString())
          .limit(1);

        if (!existing?.length) {
          alerts.push({
            organization_id: plan.organization_id,
            instructor_id: plan.instructor_id,
            student_id: studentId,
            alert_type: "stagnation",
            title: "Possível estagnação",
            message: `${stagnantExercises} de ${totalTracked} exercícios sem progressão de carga nas últimas 3 semanas. Considere ajustar o plano.`,
            data: { stagnant: stagnantExercises, total: totalTracked },
            severity: "warning",
          });
        }
      }
    }

    // ── 4. PR Achievements ─────────────────────────────────────────────
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const { data: recentPRs } = await supabase
      .from("exercise_load_history")
      .select(`
        user_id, exercise_id, load_kg, reps_completed, performed_at,
        exercises(name)
      `)
      .eq("is_pr", true)
      .gte("performed_at", oneDayAgo.toISOString());

    for (const pr of recentPRs || []) {
      const plan = activePlans.find((p) => p.user_id === pr.user_id);
      if (!plan) continue;

      alerts.push({
        organization_id: plan.organization_id,
        instructor_id: plan.instructor_id,
        student_id: pr.user_id,
        alert_type: "pr_achieved",
        title: "Novo recorde pessoal!",
        message: `Aluno bateu PR em ${(pr as any).exercises?.name}: ${pr.load_kg}kg × ${pr.reps_completed} reps.`,
        data: { exercise_id: pr.exercise_id, load_kg: pr.load_kg, reps: pr.reps_completed },
        severity: "info",
      });
    }

    // ── Insert All Alerts ──────────────────────────────────────────────
    if (alerts.length > 0) {
      await supabase.from("ai_alerts").insert(alerts);
    }

    return new Response(
      JSON.stringify({ ok: true, alerts_created: alerts.length }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("[AI Alerts Cron] Error:", error);
    await captureException(error, { functionName: "ai-alerts-cron" });
    return new Response(
      JSON.stringify({ error: "Internal error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
