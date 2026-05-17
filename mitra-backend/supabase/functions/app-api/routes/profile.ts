// ============================================================================
// MITRA - Profile Route Handler
// ============================================================================
// Endpoints: GET /profile/{action}, POST /profile/{action}
// ============================================================================

import { jsonResponse, badRequest } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handleProfile(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, url, method, req, action } = ctx;

  // GET /profile or GET /profile/me
  if ((action === "index" || action === "me") && method === "GET") {
    const { data } = await supabase
      .from("profiles")
      .select(`
        *,
        subscriptions(*, plans(*), home_gym:gyms(id, name, slug)),
        notification_preferences(*)
      `)
      .eq("id", userId)
      .eq("subscriptions.status", "active")
      .single();
    return jsonResponse({ profile: data });
  }

  // POST /profile/update
  if (action === "update" && method === "POST") {
    const body = await req.json();
    const allowed = ["full_name", "phone", "date_of_birth", "emergency_contact", "emergency_phone"];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }
    const { data } = await supabase.from("profiles").update(updates).eq("id", userId).select().single();
    return jsonResponse({ profile: data });
  }

  // POST /profile/avatar
  if (action === "avatar" && method === "POST") {
    const formData = await req.formData();
    const file = formData.get("avatar") as File;
    if (!file) return badRequest("No file");

    const ext = file.name.split(".").pop();
    const path = `avatars/${userId}.${ext}`;
    const { error: uploadErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (uploadErr) return jsonResponse({ error: "Upload failed" }, 500);

    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
    await supabase.from("profiles").update({ avatar_url: urlData.publicUrl }).eq("id", userId);
    return jsonResponse({ avatar_url: urlData.publicUrl });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
