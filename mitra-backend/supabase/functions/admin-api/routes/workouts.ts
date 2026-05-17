// ============================================================================
// MITRA - Admin API - Workouts Route Handler
// ============================================================================
import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleWorkouts(ctx: RouteContext): Promise<Response> {
  const { supabase, method, req, userId, url, profile, action, subAction, corsOpts } = ctx;

  // GET /workouts/exercises → lista de exercícios
  if (action === "exercises") {
    if (method === "POST") {
      const body = await req.json();
      const { data } = await supabase.from("exercises").insert(body).select().single();
      return jsonResponse(data, 200, corsOpts);
    }
    const { data } = await supabase
      .from("exercises")
      .select("id, name, muscle_group, equipment, gif_url")
      .order("muscle_group")
      .order("name");
    return jsonResponse(data || [], 200, corsOpts);
  }

  // POST /workouts/assign → atribuir treino a aluno
  if (action === "assign" && method === "POST") {
    const { user_id: studentId, template_id, notes } = await req.json();
    await supabase
      .from("user_workout_plans")
      .update({ is_active: false })
      .eq("user_id", studentId)
      .eq("is_active", true);

    const { data } = await supabase
      .from("user_workout_plans")
      .insert({
        user_id: studentId,
        template_id,
        assigned_by: userId,
        notes,
      })
      .select()
      .single();
    return jsonResponse({ plan: data }, 200, corsOpts);
  }

  // POST /workouts (index) → criar template
  if (action === "index" && method === "POST") {
    const body = await req.json();
    const { name, description, category, difficulty, exercises } = body;

    const { data: template } = await supabase
      .from("workout_templates")
      .insert({
        name,
        description,
        category,
        difficulty,
        organization_id: profile.organization_id,
        created_by: userId,
      })
      .select()
      .single();

    if (template && exercises && exercises.length > 0) {
      const exerciseRows = exercises.map((ex: any, i: number) => ({
        template_id: template.id,
        exercise_id: ex.exercise_id,
        order_index: i + 1,
        sets: ex.sets || 3,
        reps: ex.reps || "10",
        rest_seconds: ex.rest_seconds || 60,
      }));
      await supabase.from("workout_template_exercises").insert(exerciseRows);
    }

    return jsonResponse(template, 200, corsOpts);
  }

  // GET /workouts/{id} → detalhe do template
  if (action !== "index") {
    const templateId = action;
    const { data: template } = await supabase
      .from("workout_templates")
      .select(`
        id, name, description, category, difficulty, estimated_duration, created_at,
        workout_template_exercises(
          id, order_index, sets, reps, rest_seconds, notes,
          exercise:exercises(id, name, muscle_group, equipment, gif_url)
        ),
        user_workout_plans(id)
      `)
      .eq("id", templateId)
      .single();

    if (!template) {
      return jsonResponse({ error: "Template not found" }, 404, corsOpts);
    }

    const result = {
      id: template.id,
      name: template.name,
      description: template.description,
      category: template.category,
      difficulty: template.difficulty,
      created_at: template.created_at,
      exercises_count: (template.workout_template_exercises || []).length,
      assigned_count: (template.user_workout_plans || []).length,
      exercises: (template.workout_template_exercises || [])
        .sort((a: any, b: any) => a.order_index - b.order_index)
        .map((wte: any) => ({
          id: wte.id,
          exercise: wte.exercise,
          sets: wte.sets,
          reps: wte.reps,
          rest_seconds: wte.rest_seconds,
          order: wte.order_index,
          notes: wte.notes || null,
        })),
    };

    return jsonResponse(result, 200, corsOpts);
  }

  // GET /workouts (index) → lista de templates
  const search = url.searchParams.get("search");
  let query = supabase
    .from("workout_templates")
    .select(`
      id, name, description, category, difficulty, created_at,
      workout_template_exercises(id),
      user_workout_plans(id)
    `)
    .eq("organization_id", profile.organization_id)
    .order("created_at", { ascending: false });

  if (search) query = query.ilike("name", `%${search}%`);
  const { data } = await query;

  const templates = (data || []).map((t: any) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    category: t.category,
    difficulty: t.difficulty,
    exercises_count: (t.workout_template_exercises || []).length,
    assigned_count: (t.user_workout_plans || []).length,
    created_at: t.created_at,
  }));

  return jsonResponse(templates, 200, corsOpts);
}
