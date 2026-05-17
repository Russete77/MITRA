// ============================================================================
// MITRA - Admin API - Students Training Route Handler
// ============================================================================
// Endpoints:
//   GET /students/{id}/training-overview → student training summary
//   GET /students/{id}/load-history      → exercise load progression
//   GET /students/{id}/volume-chart      → weekly volume data
//   GET /students/{id}/notes             → instructor notes for student
//   POST /students/{id}/notes            → add note about student
// ============================================================================

import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleStudents(ctx: RouteContext): Promise<Response> {
  const { supabase, method, req, userId, url, profile, action, subAction, corsOpts } = ctx;

  const studentId = action;

  // ── GET /students → lista de alunos da org (dropdowns do training-plans) ──
  if (action === "index" && method === "GET") {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .eq("organization_id", profile.organization_id)
      .eq("role", "student")
      .order("full_name", { ascending: true });

    if (error) return jsonResponse({ error: error.message }, 400, corsOpts);

    const students = (data || []).map((s: any) => ({
      id: s.id,
      name: s.full_name,
      avatar: s.avatar_url ?? undefined,
    }));
    return jsonResponse(students, 200, corsOpts);
  }

  // ── GET /students/{id}/training-overview ────────────────────────────────
  if (subAction === "training-overview" && method === "GET") {
    // Get student profile
    const { data: student } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, date_of_birth, last_checkin_at, current_streak, total_checkins")
      .eq("id", studentId)
      .single();

    if (!student) return jsonResponse({ error: "Student not found" }, 404, corsOpts);

    // Get active plan
    const { data: activePlan } = await supabase
      .from("workout_plans")
      .select(`
        id, title, goal, periodization, cycle_weeks, current_week, status, starts_at, expires_at,
        instructor:profiles!workout_plans_instructor_id_fkey(id, full_name),
        workout_plan_days(id, day_label, focus)
      `)
      .eq("user_id", studentId)
      .eq("status", "active")
      .single();

    // Sessions last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: recentSessions } = await supabase
      .from("workout_sessions")
      .select("id, started_at, completed_at, duration_minutes, rating, plan_day_id")
      .eq("user_id", studentId)
      .gte("started_at", thirtyDaysAgo.toISOString())
      .order("started_at", { ascending: false });

    // PRs
    const { data: prs } = await supabase
      .from("exercise_load_history")
      .select("exercise_id, load_kg, reps_completed, performed_at, exercises(name, muscle_group)")
      .eq("user_id", studentId)
      .eq("is_pr", true)
      .order("performed_at", { ascending: false })
      .limit(10);

    // Plan history
    const { data: planHistory } = await supabase
      .from("workout_plans")
      .select("id, title, status, periodization, starts_at, created_at")
      .eq("user_id", studentId)
      .order("created_at", { ascending: false })
      .limit(5);

    return jsonResponse({
      student,
      active_plan: activePlan,
      recent_sessions: recentSessions || [],
      personal_records: prs || [],
      plan_history: planHistory || [],
      stats: {
        sessions_last_30d: (recentSessions || []).length,
        avg_duration: recentSessions?.length
          ? Math.round(recentSessions.reduce((sum: number, s: any) => sum + (s.duration_minutes || 0), 0) / recentSessions.length)
          : 0,
        avg_rating: recentSessions?.filter((s: any) => s.rating)?.length
          ? (recentSessions.filter((s: any) => s.rating).reduce((sum: number, s: any) => sum + s.rating, 0) / recentSessions.filter((s: any) => s.rating).length).toFixed(1)
          : null,
      },
    }, 200, corsOpts);
  }

  // ── GET /students/{id}/load-history ────────────────────────────────────
  if (subAction === "load-history" && method === "GET") {
    const exerciseId = url.searchParams.get("exercise_id");
    const days = parseInt(url.searchParams.get("days") || "90");

    const since = new Date();
    since.setDate(since.getDate() - days);

    let query = supabase
      .from("exercise_load_history")
      .select(`
        id, exercise_id, set_number, reps_completed, load_kg, difficulty, is_pr, performed_at,
        exercise:exercises(id, name, muscle_group)
      `)
      .eq("user_id", studentId)
      .gte("performed_at", since.toISOString())
      .order("performed_at", { ascending: true });

    if (exerciseId) query = query.eq("exercise_id", exerciseId);

    const { data } = await query;

    // Group by exercise for chart-friendly format
    const byExercise: Record<string, any> = {};
    for (const entry of data || []) {
      const eid = entry.exercise_id;
      if (!byExercise[eid]) {
        byExercise[eid] = {
          exercise: entry.exercise,
          entries: [],
          max_load: 0,
        };
      }
      byExercise[eid].entries.push(entry);
      if (entry.load_kg && entry.load_kg > byExercise[eid].max_load) {
        byExercise[eid].max_load = entry.load_kg;
      }
    }

    return jsonResponse({
      by_exercise: Object.values(byExercise),
      total_entries: (data || []).length,
    }, 200, corsOpts);
  }

  // ── GET /students/{id}/volume-chart ────────────────────────────────────
  if (subAction === "volume-chart" && method === "GET") {
    const weeks = parseInt(url.searchParams.get("weeks") || "12");
    const since = new Date();
    since.setDate(since.getDate() - weeks * 7);

    const { data: sessions } = await supabase
      .from("workout_sessions")
      .select("id, started_at, duration_minutes, exercises_completed")
      .eq("user_id", studentId)
      .gte("started_at", since.toISOString())
      .order("started_at", { ascending: true });

    // Group by week
    const weeklyData: Record<string, { sessions: number; total_duration: number; total_exercises: number }> = {};
    for (const session of sessions || []) {
      const date = new Date(session.started_at);
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay());
      const weekKey = weekStart.toISOString().split("T")[0];

      if (!weeklyData[weekKey]) {
        weeklyData[weekKey] = { sessions: 0, total_duration: 0, total_exercises: 0 };
      }
      weeklyData[weekKey].sessions++;
      weeklyData[weekKey].total_duration += session.duration_minutes || 0;
      weeklyData[weekKey].total_exercises += session.exercises_completed || 0;
    }

    return jsonResponse({
      weekly: Object.entries(weeklyData).map(([week, data]) => ({ week, ...data })),
    }, 200, corsOpts);
  }

  // ── POST /students/{id}/notes → add note ──────────────────────────────
  if (subAction === "notes" && method === "POST") {
    const { note, category, is_pinned } = await req.json();

    if (!note) return jsonResponse({ error: "Note text is required" }, 400, corsOpts);

    const { data } = await supabase
      .from("instructor_student_notes")
      .insert({
        instructor_id: userId,
        student_id: studentId,
        category: category || "progress",
        note,
        is_pinned: is_pinned || false,
      })
      .select()
      .single();

    return jsonResponse(data, 201, corsOpts);
  }

  // ── GET /students/{id}/notes → list notes ─────────────────────────────
  if (subAction === "notes" && method === "GET") {
    const category = url.searchParams.get("category");

    let query = supabase
      .from("instructor_student_notes")
      .select("*, instructor:profiles!instructor_student_notes_instructor_id_fkey(id, full_name)")
      .eq("student_id", studentId)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });

    if (category) query = query.eq("category", category);

    const { data } = await query;
    return jsonResponse(data || [], 200, corsOpts);
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}
