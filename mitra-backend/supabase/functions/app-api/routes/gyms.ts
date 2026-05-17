// ============================================================================
// MITRA - Gyms Route Handler
// ============================================================================
// Endpoints: GET /gyms/{action}
// ============================================================================

import { jsonResponse } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleGyms(ctx: RouteContext): Promise<Response> {
  const { supabase, url, method, action } = ctx;

  // GET /gyms
  if (action === "index" && method === "GET") {
    const { data } = await supabase
      .from("gyms")
      .select("id, name, slug, address, city, capacity, current_occupancy, operating_hours, is_active")
      .eq("is_active", true)
      .order("name");

    // Calcular % ocupação
    const gyms = (data || []).map((g: any) => ({
      ...g,
      occupancy_pct: g.capacity > 0 ? Math.round((g.current_occupancy / g.capacity) * 100) : 0,
      occupancy_level: g.capacity > 0
        ? (g.current_occupancy / g.capacity) < 0.5 ? "low"
        : (g.current_occupancy / g.capacity) < 0.8 ? "medium" : "high"
        : "unknown",
    }));

    return jsonResponse({ gyms });
  }

  // GET /gyms/classes?gym_id={id}
  if (action === "classes" && method === "GET") {
    const gymId = url.searchParams.get("gym_id");
    const { data } = await supabase
      .from("class_schedules")
      .select("*, class_type:class_types(*), instructor:profiles(id, full_name)")
      .eq("gym_id", gymId)
      .eq("is_active", true)
      .order("day_of_week")
      .order("start_time");

    return jsonResponse({ schedules: data });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
