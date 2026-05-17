// ============================================================================
// MITRA - Notifications Route Handler
// ============================================================================
// Endpoints: GET /notifications/{action}, POST /notifications/{action}
// ============================================================================

import { jsonResponse, DEFAULT_NOTIFICATIONS_LIMIT } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleNotifications(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, url, method, req, action } = ctx;

  // GET /notifications
  if (action === "index" && method === "GET") {
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = parseInt(url.searchParams.get("limit") || String(DEFAULT_NOTIFICATIONS_LIMIT));
    const offset = (page - 1) * limit;

    const { data, count } = await supabase
      .from("notifications")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    return jsonResponse({ notifications: data, total: count, page, limit });
  }

  // GET /notifications/unread-count
  if (action === "unread-count" && method === "GET") {
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null);

    return jsonResponse({ unread: count || 0 });
  }

  // POST /notifications/read
  if (action === "read" && method === "POST") {
    const body = await req.json();
    const { notification_id } = body;

    if (notification_id === "all") {
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", userId)
        .is("read_at", null);
    } else {
      if (!notification_id) return jsonResponse({ errors: ["notification_id é obrigatório"] }, 400);
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notification_id)
        .eq("user_id", userId);
    }
    return jsonResponse({ ok: true });
  }

  // GET /notifications/preferences or POST /notifications/preferences
  if (action === "preferences") {
    if (method === "POST") {
      const body = await req.json();
      await supabase
        .from("notification_preferences")
        .upsert({ user_id: userId, ...body }, { onConflict: "user_id" });
      return jsonResponse({ ok: true });
    }
    const { data } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .single();
    return jsonResponse({ preferences: data });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
