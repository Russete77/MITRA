// ============================================================================
// MITRA - Admin API - Reports Route Handler
// ============================================================================
// Report export for members, check-ins, and financial data.
// ============================================================================

import { jsonResponse } from "../../_shared/mod.ts";
import { REPORT_EXPORT_LIMIT } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleReports(ctx: RouteContext): Promise<Response> {
  const { supabase, url, profile, action, corsOpts } = ctx;

  if (action === "export") {
    const type = url.searchParams.get("type") || "members";
    const format = url.searchParams.get("format") || "json";

    if (type === "members") {
      const { data } = await supabase
        .from("profiles")
        .select(
          "full_name, cpf, phone, role, face_enrolled, total_checkins, current_streak, created_at, subscriptions(plans(name), home_gym:gyms(name), status)"
        )
        .eq("role", "student")
        .eq("organization_id", profile.organization_id);

      return jsonResponse({ data, count: data?.length }, 200, corsOpts);
    }

    if (type === "checkins") {
      const since =
        url.searchParams.get("since") ||
        new Date(Date.now() - 30 * 86400000).toISOString();
      const { data } = await supabase
        .from("check_ins")
        .select(
          "checked_in_at, checked_out_at, duration_minutes, method, user:profiles(full_name), gym:gyms(name)"
        )
        .gte("checked_in_at", since)
        .order("checked_in_at", { ascending: false });

      return jsonResponse({ data, count: data?.length }, 200, corsOpts);
    }

    if (type === "financial") {
      const { data } = await supabase
        .from("payments")
        .select("amount, status, method, due_date, paid_at, user:profiles(full_name)")
        .order("due_date", { ascending: false })
        .limit(REPORT_EXPORT_LIMIT);

      return jsonResponse({ data, count: data?.length }, 200, corsOpts);
    }
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}
