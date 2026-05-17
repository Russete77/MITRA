// ============================================================================
// MITRA - Admin API - Training Plans Route Handler (Professor-First)
// ============================================================================
// Endpoints:
//   GET    /training-plans               → list plans for instructor's org
//   GET    /training-plans/{id}          → plan detail with days + exercises
//   POST   /training-plans               → create new plan (full payload)
//   PUT    /training-plans/{id}          → update plan metadata
//   POST   /training-plans/{id}/publish  → activate plan for student
//   POST   /training-plans/{id}/archive  → archive plan
// ============================================================================

import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleTrainingPlans(ctx: RouteContext): Promise<Response> {
  const { supabase, method, req, userId, url, profile, action, subAction, corsOpts } = ctx;

  // ── POST /training-plans → create full plan ────────────────────────────
  if (action === "index" && method === "POST") {
    const body = await req.json();
    const {
      student_id, title, goal, periodization, cycle_weeks, notes, days,
    } = body;

    // Validate
    if (!student_id || !title || !periodization || !days?.length) {
      return jsonResponse({ error: "Missing required fields: student_id, title, periodization, days" }, 400, corsOpts);
    }

    // Create the plan
    const { data: plan, error: planErr } = await supabase
      .from("workout_plans")
      .insert({
        organization_id: profile.organization_id,
        user_id: student_id,
        instructor_id: userId,
        title,
        goal: goal || null,
        periodization,
        cycle_weeks: cycle_weeks || 4,
        notes: notes || null,
        status: "draft",
      })
      .select()
      .single();

    if (planErr || !plan) {
      return jsonResponse({ error: "Failed to create plan", detail: planErr?.message }, 500, corsOpts);
    }

    // Create days and exercises
    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const { data: dayRow, error: dayErr } = await supabase
        .from("workout_plan_days")
        .insert({
          plan_id: plan.id,
          day_label: day.day_label,
          focus: day.focus,
          warmup_instructions: day.warmup_instructions || null,
          cooldown_instructions: day.cooldown_instructions || null,
          estimated_duration: day.estimated_duration || null,
          order_index: i + 1,
        })
        .select()
        .single();

      if (dayErr || !dayRow) continue;

      if (day.exercises?.length) {
        const exerciseRows = day.exercises.map((ex: any, j: number) => ({
          day_id: dayRow.id,
          exercise_id: ex.exercise_id,
          order_index: j + 1,
          sets: ex.sets || 3,
          reps: ex.reps || "12",
          load_kg: ex.load_kg || null,
          rest_seconds: ex.rest_seconds || 60,
          tempo: ex.tempo || null,
          technique: ex.technique || "normal",
          superset_group: ex.superset_group || null,
          notes: ex.notes || null,
          progression_rule: ex.progression_rule || null,
        }));
        await supabase.from("workout_plan_exercises").insert(exerciseRows);
      }
    }

    // Return full plan with days
    return await getFullPlan(supabase, plan.id, corsOpts);
  }

  // ── POST /training-plans/{id}/publish → activate plan ──────────────────
  if (subAction === "publish" && method === "POST") {
    const planId = action;

    // Deactivate any existing active plan for this student
    const { data: plan } = await supabase
      .from("workout_plans")
      .select("user_id")
      .eq("id", planId)
      .single();

    if (!plan) return jsonResponse({ error: "Plan not found" }, 404, corsOpts);

    await supabase
      .from("workout_plans")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("user_id", plan.user_id)
      .eq("status", "active");

    // Activate this plan
    const { data: updated } = await supabase
      .from("workout_plans")
      .update({
        status: "active",
        current_week: 1,
        starts_at: new Date().toISOString().split("T")[0],
        updated_at: new Date().toISOString(),
      })
      .eq("id", planId)
      .select()
      .single();

    return jsonResponse({ plan: updated }, 200, corsOpts);
  }

  // ── POST /training-plans/{id}/archive → archive plan ───────────────────
  if (subAction === "archive" && method === "POST") {
    const { data: updated } = await supabase
      .from("workout_plans")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", action)
      .select()
      .single();

    return jsonResponse({ plan: updated }, 200, corsOpts);
  }

  // ── PUT /training-plans/{id} → update plan metadata ────────────────────
  if (action !== "index" && !subAction && method === "PUT") {
    const body = await req.json();
    const allowedFields: Record<string, unknown> = {};
    for (const key of ["title", "goal", "notes", "cycle_weeks"]) {
      if (body[key] !== undefined) allowedFields[key] = body[key];
    }
    allowedFields.updated_at = new Date().toISOString();

    const { data: updated } = await supabase
      .from("workout_plans")
      .update(allowedFields)
      .eq("id", action)
      .select()
      .single();

    return jsonResponse({ plan: updated }, 200, corsOpts);
  }

  // ── GET /training-plans/{id} → full plan detail ────────────────────────
  if (action !== "index" && !subAction && method === "GET") {
    return await getFullPlan(supabase, action, corsOpts);
  }

  // ── GET /training-plans → list plans ───────────────────────────────────
  const studentId = url.searchParams.get("student_id");
  const status = url.searchParams.get("status");
  const search = url.searchParams.get("search");

  let query = supabase
    .from("workout_plans")
    .select(`
      id, title, goal, periodization, cycle_weeks, current_week, status,
      ai_generated, starts_at, expires_at, created_at,
      student:profiles!workout_plans_user_id_fkey(id, full_name, avatar_url),
      instructor:profiles!workout_plans_instructor_id_fkey(id, full_name),
      workout_plan_days(id)
    `)
    .eq("organization_id", profile.organization_id)
    .order("created_at", { ascending: false });

  if (studentId) query = query.eq("user_id", studentId);
  if (status) query = query.eq("status", status);
  if (search) query = query.ilike("title", `%${search}%`);

  const { data } = await query;

  const plans = (data || []).map((p: any) => ({
    ...p,
    days_count: (p.workout_plan_days || []).length,
    workout_plan_days: undefined,
  }));

  return jsonResponse(plans, 200, corsOpts);
}

// Helper: fetch full plan with all nested data
async function getFullPlan(supabase: any, planId: string, corsOpts: any) {
  const { data: plan } = await supabase
    .from("workout_plans")
    .select(`
      *,
      student:profiles!workout_plans_user_id_fkey(id, full_name, avatar_url, date_of_birth),
      instructor:profiles!workout_plans_instructor_id_fkey(id, full_name, avatar_url),
      workout_plan_days(
        *,
        workout_plan_exercises(
          *,
          exercise:exercises(id, name, muscle_group, equipment, gif_url)
        )
      )
    `)
    .eq("id", planId)
    .single();

  if (!plan) return jsonResponse({ error: "Plan not found" }, 404, corsOpts);

  // Sort days and exercises
  plan.days = (plan.workout_plan_days || [])
    .sort((a: any, b: any) => a.order_index - b.order_index)
    .map((day: any) => ({
      ...day,
      exercises: (day.workout_plan_exercises || [])
        .sort((a: any, b: any) => a.order_index - b.order_index),
      workout_plan_exercises: undefined,
    }));
  delete plan.workout_plan_days;

  return jsonResponse(plan, 200, corsOpts);
}
