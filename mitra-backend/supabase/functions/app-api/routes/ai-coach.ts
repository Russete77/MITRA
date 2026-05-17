// ============================================================================
// MITRA - AI Coach Route Handler
// ============================================================================
// Endpoints:
//   POST /app-api/ai-coach/generate - Generate a new personalized workout plan
//   GET /app-api/ai-coach/history - Get history of AI-generated plans
//   POST /app-api/ai-coach/feedback - Submit feedback on generated plan
// ============================================================================

import { jsonResponse, validate, schemas, recordEvent, checkRateLimit } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";
import type { AiCoachRequest, AiCoachPlan, AiCoachWeeklyPlan } from "@mitra/types";

// Rate limit: 3 AI generations per user per day
const AI_COACH_RATE_LIMIT = 3;
const RATE_LIMIT_WINDOW_HOURS = 24;

interface UserProfile {
  id: string;
  full_name: string;
  date_of_birth?: string;
}

interface UserAssessment {
  experience_level?: string;
  fitness_goal?: string;
  injuries?: string;
}

interface RecentWorkout {
  id: string;
  created_at: string;
}

interface CheckInRecord {
  checked_in_at: string;
}

async function fetchUserContext(supabase: any, userId: string) {
  // Fetch user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, date_of_birth")
    .eq("id", userId)
    .single();

  // Fetch recent workout sessions (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const { data: recentWorkouts } = await supabase
    .from("workout_sessions")
    .select("id, created_at")
    .eq("user_id", userId)
    .gte("created_at", thirtyDaysAgo.toISOString())
    .order("created_at", { ascending: false });

  // Fetch check-in frequency (last 7 days)
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const { data: recentCheckins } = await supabase
    .from("check_ins")
    .select("checked_in_at")
    .eq("user_id", userId)
    .gte("checked_in_at", sevenDaysAgo.toISOString())
    .order("checked_in_at", { ascending: false });

  // Fetch physical assessments (most recent)
  const { data: assessments } = await supabase
    .from("physical_assessments")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1);

  return {
    profile: profile as UserProfile | null,
    recentWorkouts: (recentWorkouts || []) as RecentWorkout[],
    recentCheckins: (recentCheckins || []) as CheckInRecord[],
    assessment: assessments && assessments.length > 0 ? assessments[0] : null,
  };
}

function buildPrompt(
  userContext: {
    profile: UserProfile | null;
    recentWorkouts: RecentWorkout[];
    recentCheckins: CheckInRecord[];
    assessment: any;
  },
  request: AiCoachRequest
): string {
  const workoutFrequency = userContext.recentCheckins.length > 0
    ? `${userContext.recentCheckins.length} check-ins in the last 7 days`
    : "No recent check-ins";

  const recentWorkoutCount = userContext.recentWorkouts.length;

  return `You are an expert fitness coach creating a personalized weekly workout plan. Create a detailed, practical workout plan based on the following user information:

USER PROFILE:
- Name: ${userContext.profile?.full_name || "User"}
- Age: ${userContext.profile?.date_of_birth ? Math.floor((new Date().getTime() - new Date(userContext.profile.date_of_birth).getTime()) / (1000 * 60 * 60 * 24 * 365.25)) : "Unknown"}
- Recent workout frequency: ${workoutFrequency}
- Recent workouts (last 30 days): ${recentWorkoutCount}

FITNESS GOALS & PREFERENCES:
- Primary Goal: ${request.goal.replace(/_/g, ' ')}
- Days per week: ${request.days_per_week}
- Session duration: ${request.session_duration} minutes
- Available equipment: ${request.equipment.replace(/_/g, ' ')}
- Injuries/Limitations: ${request.injuries || 'None reported'}
- Additional preferences: ${request.preferences || 'None'}

REQUIREMENTS:
Generate a complete weekly periodization plan with the following structure:

1. PLAN OVERVIEW: Provide a name and description of the overall strategy (2-3 sentences)

2. DAILY BREAKDOWN: For each ${request.days_per_week} training day, include:
   - Day name (e.g., "Day 1 - Upper Power")
   - Main focus/muscle groups
   - Detailed warmup routine
   - Exercise list with:
     * Exercise name
     * Target muscle group
     * Sets x Reps (e.g., "4x6-8" or "3x10-12")
     * Rest period in seconds
     * Tempo (if applicable, e.g., "3-0-1-0")
     * Notes or form cues
     * Alternative exercises (if equipment unavailable)
   - Cool down routine
   - Estimated duration

3. ADDITIONAL GUIDANCE:
   - Cardio recommendations based on goal
   - Nutrition tips tailored to the goal
   - Progressive overload recommendations for next 4-6 weeks

FORMAT THE RESPONSE AS VALID JSON with this exact structure:
{
  "name": "string (plan name)",
  "description": "string (2-3 sentence overview)",
  "days": [
    {
      "day_number": number (1-${request.days_per_week}),
      "name": "string (e.g., 'Day 1 - Upper Power')",
      "focus": "string (muscle groups/focus)",
      "warmup": "string (detailed warmup routine)",
      "exercises": [
        {
          "name": "string",
          "muscle_group": "string",
          "sets": number,
          "reps": "string (e.g., '8-10' or '10')",
          "rest_seconds": number,
          "tempo": "string (optional, e.g., '3-0-1-0')",
          "notes": "string (optional form cues/tips)",
          "alternatives": ["string (alternative exercises)"]
        }
      ],
      "cooldown": "string (cool down routine)",
      "estimated_duration": number (in minutes)
    }
  ],
  "cardio_recommendation": "string (1-2 sentences)",
  "nutrition_tips": "string (2-3 sentences with specific tips for ${request.goal.replace(/_/g, ' ')})",
  "progression_notes": "string (2-3 sentences on how to progress)"
}

Ensure the plan is realistic, safe, and tailored to the user's equipment and time constraints.`;
}

async function callLlmApi(prompt: string): Promise<AiCoachWeeklyPlan> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY") || Deno.env.get("OPENAI_API_KEY");

  if (!apiKey) {
    throw new Error("LLM API key not configured");
  }

  // Try Anthropic Claude first
  if (Deno.env.get("ANTHROPIC_API_KEY")) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 4000,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Anthropic API error: ${error}`);
      }

      const data = await response.json() as any;
      const content = data.content[0]?.text;

      if (!content) {
        throw new Error("No content in Anthropic response");
      }

      // Extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("Could not extract JSON from Anthropic response");
      }

      return JSON.parse(jsonMatch[0]) as AiCoachWeeklyPlan;
    } catch (error) {
      console.error("[AI Coach] Anthropic error:", error);
      throw error;
    }
  }

  // Fallback to OpenAI
  if (Deno.env.get("OPENAI_API_KEY")) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4-turbo",
          max_tokens: 4000,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenAI API error: ${error}`);
      }

      const data = await response.json() as any;
      const content = data.choices[0]?.message?.content;

      if (!content) {
        throw new Error("No content in OpenAI response");
      }

      // Extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("Could not extract JSON from OpenAI response");
      }

      return JSON.parse(jsonMatch[0]) as AiCoachWeeklyPlan;
    } catch (error) {
      console.error("[AI Coach] OpenAI error:", error);
      throw error;
    }
  }

  throw new Error("No LLM API key configured");
}

async function checkGenerationLimit(supabase: any, userId: string): Promise<boolean> {
  const twentyFourHoursAgo = new Date();
  twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - RATE_LIMIT_WINDOW_HOURS);

  const { data, error } = await supabase
    .from("ai_coach_plans")
    .select("id")
    .eq("user_id", userId)
    .gte("created_at", twentyFourHoursAgo.toISOString());

  if (error) {
    console.error("[AI Coach] Rate limit check error:", error);
    return false;
  }

  return (data || []).length < AI_COACH_RATE_LIMIT;
}

export async function handleAiCoach(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, method, req, action } = ctx;

  // POST /ai-coach/generate
  if (action === "generate" && method === "POST") {
    try {
      const body = await req.json() as any;

      // Validate request
      const request = body as AiCoachRequest;
      if (!request.goal || !request.days_per_week || !request.session_duration || !request.equipment) {
        return jsonResponse(
          { error: "Missing required fields: goal, days_per_week, session_duration, equipment" },
          400
        );
      }

      // Check rate limit
      const canGenerate = await checkGenerationLimit(supabase, userId);
      if (!canGenerate) {
        return jsonResponse(
          {
            error: `AI generation limit reached. Max ${AI_COACH_RATE_LIMIT} generations per 24 hours.`,
            retryAfter: RATE_LIMIT_WINDOW_HOURS * 3600
          },
          429
        );
      }

      // Fetch user context
      const userContext = await fetchUserContext(supabase, userId);

      // Build prompt
      const prompt = buildPrompt(userContext, request);

      // Call LLM
      const plan = await callLlmApi(prompt);

      // Save to database
      const { data: savedPlan, error: saveError } = await supabase
        .from("ai_coach_plans")
        .insert({
          user_id: userId,
          request,
          plan,
        })
        .select()
        .single();

      if (saveError) {
        console.error("[AI Coach] Save error:", saveError);
        return jsonResponse({ error: "Failed to save plan" }, 500);
      }

      // Record event
      await recordEvent(supabase, {
        p_category: "workout",
        p_event_type: "ai_coach.plan_generated",
        p_aggregate_type: "ai_coach_plan",
        p_aggregate_id: savedPlan.id,
        p_actor_id: userId,
        p_data: { goal: request.goal, days_per_week: request.days_per_week },
      });

      return jsonResponse({ plan: savedPlan as AiCoachPlan });
    } catch (error) {
      console.error("[AI Coach] Generation error:", error);
      const message = error instanceof Error ? error.message : "Failed to generate plan";
      return jsonResponse(
        { error: message },
        error instanceof Error && error.message.includes("limit") ? 429 : 500
      );
    }
  }

  // GET /ai-coach/history
  if (action === "history" && method === "GET") {
    try {
      const { data: plans, error } = await supabase
        .from("ai_coach_plans")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) {
        console.error("[AI Coach] History fetch error:", error);
        return jsonResponse({ error: "Failed to fetch history" }, 500);
      }

      return jsonResponse({ plans: (plans || []) as AiCoachPlan[] });
    } catch (error) {
      console.error("[AI Coach] History error:", error);
      return jsonResponse({ error: "Failed to fetch history" }, 500);
    }
  }

  // POST /ai-coach/feedback
  if (action === "feedback" && method === "POST") {
    try {
      const body = await req.json() as any;
      const { plan_id, rating, comment } = body;

      if (!plan_id || !rating) {
        return jsonResponse({ error: "Missing required fields: plan_id, rating" }, 400);
      }

      if (rating < 1 || rating > 5) {
        return jsonResponse({ error: "Rating must be between 1 and 5" }, 400);
      }

      // Update plan with feedback
      const { data: updatedPlan, error } = await supabase
        .from("ai_coach_plans")
        .update({
          feedback_rating: rating,
          feedback_comment: comment || null,
        })
        .eq("id", plan_id)
        .eq("user_id", userId)
        .select()
        .single();

      if (error) {
        console.error("[AI Coach] Feedback update error:", error);
        return jsonResponse({ error: "Failed to save feedback" }, 500);
      }

      // Record event
      await recordEvent(supabase, {
        p_category: "workout",
        p_event_type: "ai_coach.feedback_submitted",
        p_aggregate_type: "ai_coach_plan",
        p_aggregate_id: plan_id,
        p_actor_id: userId,
        p_data: { rating, comment },
      });

      return jsonResponse({ plan: updatedPlan as AiCoachPlan });
    } catch (error) {
      console.error("[AI Coach] Feedback error:", error);
      return jsonResponse({ error: "Failed to save feedback" }, 500);
    }
  }

  return jsonResponse({ error: "Not found" }, 404);
}
