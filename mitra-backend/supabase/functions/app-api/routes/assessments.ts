// ============================================================================
// MITRA - Assessments Route Handler
// ============================================================================
// Endpoints: GET /assessments/{action}
// ============================================================================

import { jsonResponse } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleAssessments(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, method, action } = ctx;

  // GET /assessments
  if (action === "index" && method === "GET") {
    const { data } = await supabase
      .from("physical_assessments")
      .select("*, assessed_by:profiles!physical_assessments_assessed_by_fkey(full_name)")
      .eq("user_id", userId)
      .order("assessment_date", { ascending: false });
    return jsonResponse({ assessments: data });
  }

  // GET /assessments/latest
  if (action === "latest" && method === "GET") {
    const { data } = await supabase
      .from("physical_assessments")
      .select("*")
      .eq("user_id", userId)
      .order("assessment_date", { ascending: false })
      .limit(1)
      .single();
    return jsonResponse({ assessment: data });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
