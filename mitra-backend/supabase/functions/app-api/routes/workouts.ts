// ============================================================================
// MITRA - Workouts Route Handler (Professor-First System)
// ============================================================================
// Endpoints:
//   GET  /workouts/plans          → active plans with days + exercises
//   GET  /workouts/sessions       → session history
//   POST /workouts/sessions       → start new session
//   POST /workouts/complete       → complete a session
//   POST /workouts/log-set        → log individual set
//   POST /workouts/exercise-feedback → difficulty feedback per exercise
//   GET  /workouts/evolution      → evolution charts data
//   GET  /workouts/prs            → personal records
// ============================================================================

import { jsonResponse, validate, schemas, recordEvent, DEFAULT_HISTORY_LIMIT } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleWorkouts(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, method, req, action, url } = ctx;

  // ── GET /workouts/plans → active plans with full details ───────────────
  if (action === "plans" && method === "GET") {
    // New professor-built plans
    const { data: newPlans } = await supabase
      .from("workout_plans")
      .select(`
        *,
        instructor:profiles!workout_plans_instructor_id_fkey(id, full_name, avatar_url),
        workout_plan_days(
          *,
          workout_plan_exercises(
            *,
            exercise:exercises(id, name, muscle_group, equipment, gif_url)
          )
        )
      `)
      .eq("user_id", userId)
      .eq("status", "active");

    // Format response
    const plans = (newPlans || []).map((plan: any) => ({
      ...plan,
      days: (plan.workout_plan_days || [])
        .sort((a: any, b: any) => a.order_index - b.order_index)
        .map((day: any) => ({
          ...day,
          exercises: (day.workout_plan_exercises || [])
            .sort((a: any, b: any) => a.order_index - b.order_index)
            .map((ex: any) => ({
              ...ex,
              // Include last performed load for this exercise
              previous_load: null, // will be populated below
            })),
          workout_plan_exercises: undefined,
        })),
      workout_plan_days: undefined,
    }));

    // Fetch previous loads for all exercises in active plans
    if (plans.length > 0) {
      const exerciseIds = plans.flatMap((p: any) =>
        p.days.flatMap((d: any) =>
          d.exercises.map((e: any) => e.exercise_id)
        )
      );
      const uniqueExerciseIds = [...new Set(exerciseIds)];

      if (uniqueExerciseIds.length > 0) {
        const { data: lastLoads } = await supabase
          .from("exercise_load_history")
          .select("exercise_id, load_kg, reps_completed, performed_at")
          .eq("user_id", userId)
          .in("exercise_id", uniqueExerciseIds)
          .order("performed_at", { ascending: false });

        // Build map of latest load per exercise
        const loadMap: Record<string, { load_kg: number; reps: number; date: string }> = {};
        for (const entry of lastLoads || []) {
          if (!loadMap[entry.exercise_id]) {
            loadMap[entry.exercise_id] = {
              load_kg: entry.load_kg,
              reps: entry.reps_completed,
              date: entry.performed_at,
            };
          }
        }

        // Attach to exercises
        for (const plan of plans) {
          for (const day of plan.days) {
            for (const ex of day.exercises) {
              ex.previous_load = loadMap[ex.exercise_id] || null;
            }
          }
        }
      }
    }

    // Also include legacy template-based plans for backwards compatibility
    const { data: legacyPlans } = await supabase
      .from("user_workout_plans")
      .select(`
        *,
        template:workout_templates(
          *, exercises:workout_template_exercises(
            *, exercise:exercises(*)
          )
        ),
        assigned_by:profiles!user_workout_plans_assigned_by_fkey(full_name)
      `)
      .eq("user_id", userId)
      .eq("is_active", true);

    return jsonResponse({
      plans,
      legacy_plans: legacyPlans || [],
    });
  }

  // ── POST /workouts/sessions → start session ───────────────────────────
  if (action === "sessions") {
    if (method === "POST") {
      const body = await req.json();
      const { plan_id, plan_day_id, template_id, gym_id } = body;

      // Support both new plans and legacy templates
      let exercisesTotal = 0;

      if (plan_day_id) {
        const { data: dayExercises } = await supabase
          .from("workout_plan_exercises")
          .select("id")
          .eq("day_id", plan_day_id);
        exercisesTotal = dayExercises?.length || 0;
      } else if (template_id) {
        const { data: template } = await supabase
          .from("workout_templates")
          .select("id, workout_template_exercises(id)")
          .eq("id", template_id)
          .single();
        exercisesTotal = template?.workout_template_exercises?.length || 0;
      }

      const { data: session } = await supabase.from("workout_sessions").insert({
        user_id: userId,
        template_id: template_id || null,
        plan_id: plan_id || null,
        plan_day_id: plan_day_id || null,
        gym_id: gym_id || null,
        exercises_total: exercisesTotal,
      }).select().single();

      await recordEvent(supabase, {
        p_category: "workout",
        p_event_type: "workout.started",
        p_aggregate_type: "workout_session",
        p_aggregate_id: session!.id,
        p_actor_id: userId,
        p_data: { plan_id, plan_day_id, template_id, gym_id },
        p_gym_id: gym_id,
      });

      return jsonResponse({ session });
    }

    // GET single: ?id=<uuid> → sessão do próprio usuário com séries
    const sessionId = url.searchParams.get("id");
    if (sessionId) {
      const { data: one } = await supabase
        .from("workout_sessions")
        .select(`
          *,
          template:workout_templates(name, category),
          plan_day:workout_plan_days(day_label, focus)
        `)
        .eq("id", sessionId)
        .eq("user_id", userId)
        .single();

      if (!one) {
        return jsonResponse({ error: "Session not found" }, 404);
      }

      const { data: sets } = await supabase
        .from("workout_session_sets")
        .select("*, exercise:exercises(id, name, muscle_group, gif_url)")
        .eq("session_id", sessionId)
        .order("set_number", { ascending: true });

      return jsonResponse({ session: { ...one, sets: sets || [] } });
    }

    // GET: history (lista)
    const { data } = await supabase
      .from("workout_sessions")
      .select(`
        *,
        template:workout_templates(name, category),
        plan_day:workout_plan_days(day_label, focus)
      `)
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(DEFAULT_HISTORY_LIMIT);

    return jsonResponse({ sessions: data });
  }

  // ── POST /workouts/log-set → log an individual set ────────────────────
  if (action === "log-set" && method === "POST") {
    const body = await req.json();
    const { session_id, exercise_id, plan_exercise_id, set_number, reps, weight_kg, difficulty, is_warmup, notes } = body;

    if (!session_id || !exercise_id || !set_number) {
      return jsonResponse({ error: "session_id, exercise_id, and set_number are required" }, 400);
    }

    // Verify session belongs to user
    const { data: session } = await supabase
      .from("workout_sessions")
      .select("id")
      .eq("id", session_id)
      .eq("user_id", userId)
      .single();

    if (!session) {
      return jsonResponse({ error: "Session not found" }, 404);
    }

    const { data: setData } = await supabase
      .from("workout_session_sets")
      .insert({
        session_id,
        exercise_id,
        plan_exercise_id: plan_exercise_id || null,
        set_number,
        reps: reps || null,
        weight_kg: weight_kg || null,
        difficulty: difficulty || null,
        is_warmup: is_warmup || false,
        notes: notes || null,
      })
      .select()
      .single();

    // The trigger fn_populate_load_history will auto-create exercise_load_history entry

    return jsonResponse({ set: setData });
  }

  // ── POST /workouts/exercise-feedback → difficulty feedback ─────────────
  if (action === "exercise-feedback" && method === "POST") {
    const { session_id, exercise_id, difficulty, notes } = await req.json();

    // Update all sets for this exercise in this session with the feedback
    await supabase
      .from("workout_session_sets")
      .update({ difficulty })
      .eq("session_id", session_id)
      .eq("exercise_id", exercise_id);

    // Also update the load history entries
    await supabase
      .from("exercise_load_history")
      .update({ difficulty })
      .eq("session_id", session_id)
      .eq("exercise_id", exercise_id)
      .eq("user_id", userId);

    return jsonResponse({ ok: true });
  }

  // ── POST /workouts/complete → complete session ─────────────────────────
  if (action === "complete" && method === "POST") {
    const body = await req.json();
    const { session_id, exercises_completed, rating, notes, overall_difficulty } = body;

    // Fetch existing session to determine if already completed (idempotency guard)
    const { data: existing } = await supabase
      .from("workout_sessions")
      .select("completed_at, started_at, exercises_completed")
      .eq("id", session_id)
      .eq("user_id", userId)
      .single();

    if (!existing) {
      return jsonResponse({ error: "Session not found" }, 404);
    }

    // ── Already completed: only update mutable feedback fields ────────────
    if (existing.completed_at) {
      const patch: Record<string, unknown> = {};
      if (overall_difficulty !== undefined) patch.overall_difficulty = overall_difficulty;
      if (rating !== undefined) patch.rating = rating;
      if (notes !== undefined) patch.notes = notes;
      const { data: session } = await supabase
        .from("workout_sessions")
        .update(patch)
        .eq("id", session_id)
        .eq("user_id", userId)
        .select()
        .single();
      return jsonResponse({ ok: true, session });
    }

    // ── First completion: set completed_at, duration, exercises, metrics ──
    const { data: session } = await supabase
      .from("workout_sessions")
      .update({
        completed_at: new Date().toISOString(),
        duration_minutes: 0,
        exercises_completed,
        rating,
        notes,
        overall_difficulty: overall_difficulty || null,
      })
      .eq("id", session_id)
      .eq("user_id", userId)
      .select()
      .single();

    if (session) {
      const duration = Math.round(
        (new Date(session.completed_at!).getTime() - new Date(session.started_at).getTime()) / 60000
      );
      await supabase.from("workout_sessions").update({ duration_minutes: duration }).eq("id", session_id);

      // Update daily metrics
      await supabase.from("user_daily_metrics").upsert({
        user_id: userId,
        date: new Date().toISOString().split("T")[0],
        workout_sessions: 1,
        workout_duration_minutes: duration,
        exercises_completed: exercises_completed || 0,
      }, { onConflict: "user_id,date" });

      await recordEvent(supabase, {
        p_category: "workout",
        p_event_type: "workout.completed",
        p_aggregate_type: "workout_session",
        p_aggregate_id: session_id,
        p_actor_id: userId,
        p_data: { duration, exercises_completed, rating },
      });
    }

    return jsonResponse({ ok: true, session });
  }

  // ── GET /workouts/evolution → charts data ──────────────────────────────
  if (action === "evolution" && method === "GET") {
    const exerciseId = url.searchParams.get("exercise_id");
    const days = parseInt(url.searchParams.get("days") || "90");
    const since = new Date();
    since.setDate(since.getDate() - days);

    // Load progression for specific exercise or top exercises
    let loadQuery = supabase
      .from("exercise_load_history")
      .select("exercise_id, load_kg, reps_completed, is_pr, performed_at, session_id, exercises(name, muscle_group)")
      .eq("user_id", userId)
      .gte("performed_at", since.toISOString())
      .order("performed_at", { ascending: true });

    if (exerciseId) loadQuery = loadQuery.eq("exercise_id", exerciseId);

    const { data: loadData } = await loadQuery;

    // Session frequency
    const { data: sessions } = await supabase
      .from("workout_sessions")
      .select("id, started_at, duration_minutes, exercises_completed, rating, plan_day_id")
      .eq("user_id", userId)
      .gte("started_at", since.toISOString())
      .order("started_at", { ascending: true });

    // Weekly summary
    const weeklyMap: Record<string, { sessions: number; duration: number; volume: number }> = {};
    for (const s of sessions || []) {
      const date = new Date(s.started_at);
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay());
      const key = weekStart.toISOString().split("T")[0];
      if (!weeklyMap[key]) weeklyMap[key] = { sessions: 0, duration: 0, volume: 0 };
      weeklyMap[key].sessions++;
      weeklyMap[key].duration += s.duration_minutes || 0;
      weeklyMap[key].volume += s.exercises_completed || 0;
    }

    return jsonResponse({
      load_progression: loadData || [],
      weekly_summary: Object.entries(weeklyMap).map(([week, d]) => ({ week, ...d })),
      total_sessions: (sessions || []).length,
      total_prs: (loadData || []).filter((e: any) => e.is_pr).length,
    });
  }

  // ── GET /workouts/prs → personal records ───────────────────────────────
  if (action === "prs" && method === "GET") {
    // Detalhe de PR de UM exercício: ?exercise_id=<uuid>
    const prExerciseId = url.searchParams.get("exercise_id");
    if (prExerciseId) {
      const { data: recs } = await supabase
        .from("exercise_load_history")
        .select("load_kg, reps_completed, performed_at, is_pr, exercises(id, name, muscle_group)")
        .eq("user_id", userId)
        .eq("exercise_id", prExerciseId)
        .order("performed_at", { ascending: false });

      const all = recs || [];
      const prRecs = all.filter((r: any) => r.is_pr);
      const current = prRecs[0]?.load_kg ?? null;
      const previous = prRecs[1]?.load_kg ?? null;
      const exercise = (all[0] as any)?.exercises ?? null;
      const since = new Date();
      since.setDate(since.getDate() - 365);
      const progression = [...all]
        .filter((r: any) => new Date(r.performed_at) >= since)
        .sort(
          (a: any, b: any) =>
            new Date(a.performed_at).getTime() - new Date(b.performed_at).getTime(),
        )
        .map((r: any) => ({
          performed_at: r.performed_at,
          load_kg: r.load_kg,
          is_pr: r.is_pr,
        }));

      return jsonResponse({
        exercise_id: prExerciseId,
        exercise,
        current,
        previous,
        delta_kg: current != null && previous != null ? current - previous : null,
        records: prRecs,
        progression,
      });
    }

    const { data: prs } = await supabase
      .from("exercise_load_history")
      .select("exercise_id, load_kg, reps_completed, performed_at, exercises(id, name, muscle_group, equipment)")
      .eq("user_id", userId)
      .eq("is_pr", true)
      .order("performed_at", { ascending: false });

    // Deduplicate: keep only latest PR per exercise
    const latestPRs: Record<string, any> = {};
    for (const pr of prs || []) {
      if (!latestPRs[pr.exercise_id]) {
        latestPRs[pr.exercise_id] = pr;
      }
    }

    return jsonResponse({
      personal_records: Object.values(latestPRs),
      total: Object.keys(latestPRs).length,
    });
  }

  // ── GET /workouts/exercises → catálogo público (autenticado) ───────────
  if (action === "exercises" && method === "GET") {
    const q = (url.searchParams.get("q") || "").trim();
    const mg = (url.searchParams.get("muscle_group") || "").trim();
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "30", 10)));
    const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10));

    let query = supabase
      .from("exercises")
      .select(
        "id, name, slug, muscle_group, gif_url, video_url, video_duration_seconds",
        { count: "exact" },
      )
      .order("name", { ascending: true })
      .range(offset, offset + limit - 1);

    if (q) query = query.ilike("name", `%${q}%`);
    if (mg && mg.toLowerCase() !== "todos") query = query.eq("muscle_group", mg);

    const { data, count } = await query;
    return jsonResponse({ exercises: data || [], total: count || 0 });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
