// ============================================================================
// MITRA — AI Training Snapshot Cron Job
// ============================================================================
// Runs weekly to analyze each instructor's workout patterns and create
// a training snapshot for the AI draft generation system.
// Analyzes: exercise preferences, rep ranges, techniques, supersets,
// periodization patterns, and rest time preferences.
// Schedule: Weekly on Sundays at 2am via pg_cron or Supabase scheduled function
// ============================================================================

import { serve } from "std/http/server";
import { createServiceClient, captureException, requireServiceAuth } from "../_shared/mod.ts";

serve(async (req: Request) => {
  // Internal-only: cron / server-to-server credentials required
  const authError = requireServiceAuth(req);
  if (authError) return authError;

  const supabase = createServiceClient();

  try {
    // Get all instructors who have created plans
    const { data: instructors } = await supabase
      .from("profiles")
      .select("id, full_name, organization_id")
      .eq("role", "instructor");

    if (!instructors?.length) {
      return new Response(JSON.stringify({ ok: true, snapshots: 0 }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    let snapshotsCreated = 0;

    for (const instructor of instructors) {
      // Get all plans created by this instructor
      const { data: plans } = await supabase
        .from("workout_plans")
        .select(`
          id, goal, periodization, cycle_weeks,
          workout_plan_days(
            id, day_label, focus, estimated_duration,
            workout_plan_exercises(
              exercise_id, sets, reps, load_kg, rest_seconds, tempo,
              technique, superset_group,
              exercise:exercises(name, muscle_group, equipment)
            )
          )
        `)
        .eq("instructor_id", instructor.id)
        .in("status", ["active", "completed"]);

      if (!plans?.length) continue;

      // Analyze patterns
      const exerciseUsage: Record<string, { count: number; name: string; muscle_group: string }> = {};
      const techniqueUsage: Record<string, number> = {};
      const supersetPairs: Record<string, number> = {};
      let totalExercisesPerDay = 0;
      let totalDays = 0;
      const repRanges: string[] = [];
      const restTimes: number[] = [];
      const goals: Record<string, number> = {};
      const periodizations: Record<string, number> = {};

      for (const plan of plans) {
        // Track goals and periodization
        if (plan.goal) goals[plan.goal] = (goals[plan.goal] || 0) + 1;
        periodizations[plan.periodization] = (periodizations[plan.periodization] || 0) + 1;

        for (const day of plan.workout_plan_days || []) {
          totalDays++;
          const exercises = day.workout_plan_exercises || [];
          totalExercisesPerDay += exercises.length;

          // Track supersets within this day
          const supersetGroups: Record<number, string[]> = {};

          for (const ex of exercises) {
            const exerciseInfo = ex.exercise as any;
            const exId = ex.exercise_id;

            // Exercise usage
            if (!exerciseUsage[exId]) {
              exerciseUsage[exId] = {
                count: 0,
                name: exerciseInfo?.name || "Unknown",
                muscle_group: exerciseInfo?.muscle_group || "unknown",
              };
            }
            exerciseUsage[exId].count++;

            // Technique usage
            if (ex.technique && ex.technique !== "normal") {
              techniqueUsage[ex.technique] = (techniqueUsage[ex.technique] || 0) + 1;
            }

            // Rep ranges
            if (ex.reps) repRanges.push(ex.reps);

            // Rest times
            if (ex.rest_seconds) restTimes.push(ex.rest_seconds);

            // Superset tracking
            if (ex.superset_group !== null && ex.superset_group !== undefined) {
              if (!supersetGroups[ex.superset_group]) supersetGroups[ex.superset_group] = [];
              supersetGroups[ex.superset_group].push(exId);
            }
          }

          // Build superset pair frequency
          for (const [, group] of Object.entries(supersetGroups)) {
            if (group.length >= 2) {
              const sorted = group.sort();
              for (let i = 0; i < sorted.length - 1; i++) {
                const key = `${sorted[i]}|${sorted[i + 1]}`;
                supersetPairs[key] = (supersetPairs[key] || 0) + 1;
              }
            }
          }
        }
      }

      // Build snapshot data
      const topExercises = Object.entries(exerciseUsage)
        .sort(([, a], [, b]) => b.count - a.count)
        .slice(0, 20)
        .map(([id, info]) => ({ exercise_id: id, ...info }));

      const avgExercisesPerDay = totalDays > 0 ? totalExercisesPerDay / totalDays : 0;

      const avgRestSeconds = restTimes.length > 0
        ? restTimes.reduce((a, b) => a + b, 0) / restTimes.length
        : 60;

      const commonTechniques = Object.entries(techniqueUsage)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([tech]) => tech);

      const commonSupersets = Object.entries(supersetPairs)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([pair, frequency]) => {
          const [a, b] = pair.split("|");
          return {
            exercise_a: a,
            exercise_b: b,
            exercise_a_name: exerciseUsage[a]?.name || a,
            exercise_b_name: exerciseUsage[b]?.name || b,
            frequency,
          };
        });

      // Most common rep ranges
      const repCounts: Record<string, number> = {};
      for (const r of repRanges) {
        repCounts[r] = (repCounts[r] || 0) + 1;
      }

      const snapshotData = {
        top_exercises: topExercises,
        goals_distribution: goals,
        periodization_preference: periodizations,
        rep_range_distribution: repCounts,
        avg_rest_seconds: Math.round(avgRestSeconds),
        total_plans: plans.length,
        total_students: [...new Set(plans.map((p: any) => p.user_id))].length,
      };

      // Insert snapshot
      const { error } = await supabase
        .from("ai_training_snapshots")
        .insert({
          instructor_id: instructor.id,
          snapshot_data: snapshotData,
          plans_analyzed: plans.length,
          students_analyzed: [...new Set(plans.map((p: any) => p.user_id))].length,
          avg_exercises_per_day: avgExercisesPerDay,
          common_techniques: commonTechniques,
          common_supersets: commonSupersets,
          model_version: "snapshot-v1",
        });

      if (!error) snapshotsCreated++;

      // Update instructor profile with latest stats
      await supabase
        .from("instructor_profiles")
        .update({
          avg_exercises_per_day: Math.round(avgExercisesPerDay),
          preferred_exercises: topExercises.slice(0, 10).map((e) => ({
            exercise_id: e.exercise_id,
            reason: `Usado ${e.count} vezes`,
          })),
        })
        .eq("user_id", instructor.id);
    }

    return new Response(
      JSON.stringify({ ok: true, snapshots: snapshotsCreated }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("[AI Snapshot Cron] Error:", error);
    await captureException(error, { functionName: "ai-snapshot-cron" });
    return new Response(
      JSON.stringify({ error: "Internal error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
