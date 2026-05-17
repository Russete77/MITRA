// ============================================================================
// MITRA - Admin API - Instructor Profile & AI Route Handler
// ============================================================================
// Endpoints:
//   GET  /instructor/profile         → get own instructor profile
//   PUT  /instructor/profile         → update instructor profile
//   POST /instructor/ai-draft        → generate AI draft for a student
//   GET  /instructor/ai-drafts       → list pending AI drafts
//   POST /instructor/ai-drafts/{id}/approve → approve a draft
//   POST /instructor/ai-drafts/{id}/reject  → reject a draft
//   GET  /instructor/alerts          → list AI alerts
//   POST /instructor/alerts/{id}/read → mark alert as read
// ============================================================================

import { jsonResponse } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleInstructor(ctx: RouteContext): Promise<Response> {
  const { supabase, method, req, userId, url, profile, action, subAction, corsOpts } = ctx;

  // ── GET /instructor/profile ────────────────────────────────────────────
  if (action === "profile" && method === "GET") {
    let { data: instructorProfile } = await supabase
      .from("instructor_profiles")
      .select("*")
      .eq("user_id", userId)
      .single();

    // Auto-create profile if instructor doesn't have one
    if (!instructorProfile) {
      const { data: newProfile } = await supabase
        .from("instructor_profiles")
        .insert({ user_id: userId })
        .select()
        .single();
      instructorProfile = newProfile;
    }

    return jsonResponse(instructorProfile, 200, corsOpts);
  }

  // ── PUT /instructor/profile ────────────────────────────────────────────
  if (action === "profile" && method === "PUT") {
    const body = await req.json();
    const allowedFields: Record<string, unknown> = {};
    const editable = [
      "specialties", "methodology_notes", "preferred_exercises",
      "preferred_rep_ranges", "periodization_style", "default_rest_seconds",
      "avg_exercises_per_day", "certifications", "years_experience",
    ];

    for (const key of editable) {
      if (body[key] !== undefined) allowedFields[key] = body[key];
    }

    // Upsert: create if doesn't exist
    const { data: existing } = await supabase
      .from("instructor_profiles")
      .select("id")
      .eq("user_id", userId)
      .single();

    let result;
    if (existing) {
      const { data } = await supabase
        .from("instructor_profiles")
        .update(allowedFields)
        .eq("user_id", userId)
        .select()
        .single();
      result = data;
    } else {
      const { data } = await supabase
        .from("instructor_profiles")
        .insert({ user_id: userId, ...allowedFields })
        .select()
        .single();
      result = data;
    }

    return jsonResponse(result, 200, corsOpts);
  }

  // ── POST /instructor/ai-draft → generate AI draft ─────────────────────
  if (action === "ai-draft" && method === "POST") {
    const { student_id, goal, periodization, special_instructions } = await req.json();

    if (!student_id) {
      return jsonResponse({ error: "student_id is required" }, 400, corsOpts);
    }

    // Gather context for AI
    const [
      { data: student },
      { data: instructorProfile },
      { data: previousPlans },
      { data: loadHistory },
      { data: notes },
      { data: latestSnapshot },
    ] = await Promise.all([
      supabase.from("profiles").select("id, full_name, date_of_birth").eq("id", student_id).single(),
      supabase.from("instructor_profiles").select("*").eq("user_id", userId).single(),
      supabase.from("workout_plans").select("*, workout_plan_days(*, workout_plan_exercises(*, exercise:exercises(name, muscle_group)))").eq("user_id", student_id).order("created_at", { ascending: false }).limit(3),
      supabase.from("exercise_load_history").select("exercise_id, load_kg, reps_completed, performed_at, exercises(name, muscle_group)").eq("user_id", student_id).order("performed_at", { ascending: false }).limit(50),
      supabase.from("instructor_student_notes").select("*").eq("student_id", student_id).eq("instructor_id", userId).order("created_at", { ascending: false }).limit(10),
      supabase.from("ai_training_snapshots").select("*").eq("instructor_id", userId).order("created_at", { ascending: false }).limit(1),
    ]);

    // Get exercises catalog
    const { data: exercises } = await supabase
      .from("exercises")
      .select("id, name, muscle_group, equipment")
      .order("muscle_group")
      .order("name");

    // Build LLM prompt
    const context = {
      student,
      instructor_style: instructorProfile,
      previous_plans: previousPlans,
      recent_load_history: loadHistory,
      instructor_notes: notes,
      latest_snapshot: latestSnapshot?.[0] || null,
      available_exercises: exercises,
    };

    const systemPrompt = buildAiDraftSystemPrompt(instructorProfile, context);
    const userPrompt = buildAiDraftUserPrompt(student, goal, periodization, special_instructions, context);

    const startTime = Date.now();

    // Call LLM (Claude 3.5 Sonnet primary)
    let planData: any = null;
    let reasoning = "";
    let llmModel = "claude-3.5-sonnet";
    let tokensUsed = 0;

    try {
      const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
      if (anthropicKey) {
        const response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": anthropicKey,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: "claude-3-5-sonnet-20241022",
            max_tokens: 4096,
            system: systemPrompt,
            messages: [{ role: "user", content: userPrompt }],
          }),
        });

        const result = await response.json();
        const text = result.content?.[0]?.text || "";
        tokensUsed = (result.usage?.input_tokens || 0) + (result.usage?.output_tokens || 0);

        // Parse JSON from response
        const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/) || text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[1] || jsonMatch[0]);
          planData = parsed.plan || parsed;
          reasoning = parsed.reasoning || text.split("```")[0].trim();
        }
      }
    } catch (err) {
      console.error("[AI Draft] LLM error:", err);

      // Fallback to GPT-4
      try {
        const openaiKey = Deno.env.get("OPENAI_API_KEY");
        if (openaiKey) {
          llmModel = "gpt-4-turbo";
          const response = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${openaiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "gpt-4-turbo-preview",
              max_tokens: 4096,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt },
              ],
              response_format: { type: "json_object" },
            }),
          });

          const result = await response.json();
          const text = result.choices?.[0]?.message?.content || "";
          tokensUsed = (result.usage?.prompt_tokens || 0) + (result.usage?.completion_tokens || 0);
          const parsed = JSON.parse(text);
          planData = parsed.plan || parsed;
          reasoning = parsed.reasoning || "";
        }
      } catch (fallbackErr) {
        console.error("[AI Draft] Fallback LLM error:", fallbackErr);
        return jsonResponse({ error: "AI generation failed" }, 500, corsOpts);
      }
    }

    if (!planData) {
      return jsonResponse({ error: "AI generation produced no valid plan" }, 500, corsOpts);
    }

    const generationTime = Date.now() - startTime;

    // Save draft
    const { data: draft } = await supabase
      .from("ai_draft_plans")
      .insert({
        organization_id: profile.organization_id,
        instructor_id: userId,
        student_id,
        plan_data: planData,
        reasoning,
        context_used: { student_id, goal, periodization, special_instructions },
        status: "pending_review",
        llm_model: llmModel,
        llm_tokens_used: tokensUsed,
        generation_time_ms: generationTime,
      })
      .select()
      .single();

    return jsonResponse(draft, 201, corsOpts);
  }

  // ── GET /instructor/ai-drafts → list drafts ───────────────────────────
  if (action === "ai-drafts" && !subAction && method === "GET") {
    const status = url.searchParams.get("status") || "pending_review";

    const { data } = await supabase
      .from("ai_draft_plans")
      .select(`
        *,
        student:profiles!ai_draft_plans_student_id_fkey(id, full_name, avatar_url)
      `)
      .eq("instructor_id", userId)
      .eq("status", status)
      .order("created_at", { ascending: false });

    return jsonResponse(data || [], 200, corsOpts);
  }

  // ── POST /instructor/ai-drafts/{id}/approve ───────────────────────────
  if (action === "ai-drafts" && subAction) {
    const parts = subAction.split("/");
    const draftId = parts[0] || subAction;

    // Re-parse for deeper action (approve/reject)
    // Route: /instructor/ai-drafts/{draftId} with method context
    // The admin router gives us action="ai-drafts", subAction="{draftId}"
    // We need the third part from URL
    const urlParts = url.pathname.replace("/admin-api/instructor/", "").split("/");
    const draftAction = urlParts[2]; // approve or reject

    if (draftAction === "approve" && method === "POST") {
      const { data: draft } = await supabase
        .from("ai_draft_plans")
        .select("*")
        .eq("id", draftId)
        .single();

      if (!draft) return jsonResponse({ error: "Draft not found" }, 404, corsOpts);

      // Create the actual workout plan from draft data
      const pd = draft.plan_data;
      const { data: plan } = await supabase
        .from("workout_plans")
        .insert({
          organization_id: draft.organization_id,
          user_id: draft.student_id,
          instructor_id: userId,
          title: pd.title,
          goal: pd.goal || null,
          periodization: pd.periodization || "abc",
          cycle_weeks: pd.cycle_weeks || 4,
          notes: pd.notes || null,
          status: "draft",
          ai_generated: true,
          ai_draft_id: draftId,
          ai_approved_by: userId,
        })
        .select()
        .single();

      if (plan && pd.days) {
        for (let i = 0; i < pd.days.length; i++) {
          const day = pd.days[i];
          const { data: dayRow } = await supabase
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

          if (dayRow && day.exercises) {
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
      }

      // Update draft status
      await supabase
        .from("ai_draft_plans")
        .update({
          status: "approved",
          approved_plan_id: plan?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", draftId);

      return jsonResponse({ draft_id: draftId, plan }, 200, corsOpts);
    }

    if (draftAction === "reject" && method === "POST") {
      const { feedback } = await req.json();

      await supabase
        .from("ai_draft_plans")
        .update({
          status: "rejected",
          instructor_feedback: feedback || null,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", draftId);

      return jsonResponse({ ok: true }, 200, corsOpts);
    }
  }

  // ── GET /instructor/alerts → AI alerts ─────────────────────────────────
  if (action === "alerts" && method === "GET") {
    const unreadOnly = url.searchParams.get("unread") === "true";

    let query = supabase
      .from("ai_alerts")
      .select(`
        *,
        student:profiles!ai_alerts_student_id_fkey(id, full_name, avatar_url)
      `)
      .or(`instructor_id.eq.${userId},instructor_id.is.null`)
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (unreadOnly) query = query.eq("is_read", false);

    const { data } = await query;
    return jsonResponse(data || [], 200, corsOpts);
  }

  // ── POST /instructor/alerts/{id}/read → mark as read ──────────────────
  if (action === "alerts" && subAction && method === "POST") {
    await supabase
      .from("ai_alerts")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", subAction);

    return jsonResponse({ ok: true }, 200, corsOpts);
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}

// ── LLM Prompt Builders ─────────────────────────────────────────────────

function buildAiDraftSystemPrompt(instructorProfile: any, context: any): string {
  return `Você é um assistente de prescrição de treinos para academias. Seu papel é gerar planos de treino que IMITAM o estilo do professor.

REGRAS:
1. Você NUNCA publica treinos diretamente. Você gera RASCUNHOS para o professor revisar.
2. Analise o estilo do professor: exercícios preferidos, faixas de repetição, técnicas usadas, estilo de periodização.
3. Considere o histórico do aluno: cargas recentes, evolução, lesões, preferências.
4. Use APENAS exercícios do catálogo fornecido (com exercise_id válido).
5. Responda em JSON válido com a estrutura especificada.

${instructorProfile ? `
PERFIL DO PROFESSOR:
- Especialidades: ${instructorProfile.specialties?.join(", ") || "não definido"}
- Metodologia: ${instructorProfile.methodology_notes || "não definido"}
- Periodização preferida: ${instructorProfile.periodization_style || "abc"}
- Descanso padrão: ${instructorProfile.default_rest_seconds || 60}s
- Exercícios/dia: ${instructorProfile.avg_exercises_per_day || 6}
` : ""}

FORMATO DE RESPOSTA (JSON):
{
  "reasoning": "Explicação das escolhas feitas...",
  "plan": {
    "title": "Nome do plano",
    "goal": "hipertrofia|emagrecimento|condicionamento|reabilitação",
    "periodization": "single|ab|abc|abcd",
    "cycle_weeks": 4,
    "notes": "Instruções gerais...",
    "days": [
      {
        "day_label": "A",
        "focus": "Peito + Tríceps",
        "warmup_instructions": "5min esteira + rotação de ombros",
        "cooldown_instructions": "Alongamento peito e tríceps",
        "estimated_duration": 60,
        "exercises": [
          {
            "exercise_id": "uuid-do-exercicio",
            "exercise_name": "Nome",
            "muscle_group": "chest",
            "sets": 4,
            "reps": "10-12",
            "load_kg": null,
            "rest_seconds": 60,
            "tempo": "3-1-2-0",
            "technique": "normal",
            "superset_group": null,
            "notes": null,
            "progression_rule": {"type": "linear", "increment_kg": 2.5, "condition": "all_reps_completed"}
          }
        ]
      }
    ]
  }
}`;
}

function buildAiDraftUserPrompt(
  student: any,
  goal: string | undefined,
  periodization: string | undefined,
  specialInstructions: string | undefined,
  context: any,
): string {
  let prompt = `Gere um plano de treino para:

ALUNO: ${student?.full_name || "Não identificado"}
${student?.date_of_birth ? `Idade: ${Math.floor((Date.now() - new Date(student.date_of_birth).getTime()) / 31557600000)} anos` : ""}
OBJETIVO: ${goal || "hipertrofia"}
PERIODIZAÇÃO: ${periodization || "abc"}
`;

  if (specialInstructions) {
    prompt += `\nINSTRUÇÕES ESPECIAIS: ${specialInstructions}\n`;
  }

  if (context.previous_plans?.length) {
    prompt += `\nPLANOS ANTERIORES (últimos ${context.previous_plans.length}):`;
    for (const plan of context.previous_plans) {
      prompt += `\n- ${plan.title} (${plan.periodization}, ${plan.status})`;
    }
  }

  if (context.instructor_notes?.length) {
    prompt += `\n\nNOTAS DO PROFESSOR SOBRE O ALUNO:`;
    for (const note of context.instructor_notes) {
      prompt += `\n- [${note.category}] ${note.note}`;
    }
  }

  if (context.recent_load_history?.length) {
    prompt += `\n\nHISTÓRICO DE CARGAS RECENTES:`;
    const grouped: Record<string, any[]> = {};
    for (const entry of context.recent_load_history) {
      const name = entry.exercises?.name || entry.exercise_id;
      if (!grouped[name]) grouped[name] = [];
      grouped[name].push(entry);
    }
    for (const [name, entries] of Object.entries(grouped).slice(0, 10)) {
      const maxLoad = Math.max(...entries.map((e: any) => e.load_kg || 0));
      prompt += `\n- ${name}: máx ${maxLoad}kg`;
    }
  }

  if (context.available_exercises?.length) {
    prompt += `\n\nEXERCÍCIOS DISPONÍVEIS (use apenas estes exercise_id):`;
    const byGroup: Record<string, any[]> = {};
    for (const ex of context.available_exercises) {
      if (!byGroup[ex.muscle_group]) byGroup[ex.muscle_group] = [];
      byGroup[ex.muscle_group].push(ex);
    }
    for (const [group, exs] of Object.entries(byGroup)) {
      prompt += `\n${group}: ${exs.map((e: any) => `${e.name} (${e.id})`).join(", ")}`;
    }
  }

  return prompt;
}
