// ============================================================================
// MITRA - Admin API - Devices Route Handler
// ============================================================================
// Control iD device management and synchronization.
// ============================================================================

import { jsonResponse, forbidden } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

export async function handleDevices(ctx: RouteContext): Promise<Response> {
  const { supabase, url, method, req, profile, action, corsOpts } = ctx;

  if (action === "index") {
    const { data } = await supabase
      .from("controlid_devices")
      .select("*, gym:gyms(name, slug)")
      .order("gym_id");

    // Mapear para o formato esperado pelo frontend
    const devices = (data || []).map((d: any) => ({
      id: d.id,
      gym_id: d.gym_id,
      gym_name: d.gym?.name || "—",
      serial_number: d.serial_number || "",
      model: d.device_model || "",
      status: d.status || "offline",
      firmware_version: d.firmware_version || "",
      last_heartbeat: d.last_heartbeat || "",
      users_count: d.users_count || 0,
      pending_sync: 0,
      ip_address: d.device_ip || null,
    }));

    return jsonResponse(devices, 200, corsOpts);
  }

  if (action === "register" && method === "POST") {
    if (!["owner", "admin"].includes(profile.role)) {
      return forbidden("Only owners/admins can register devices", corsOpts);
    }

    const body = await req.json();
    const { data } = await supabase.from("controlid_devices").insert(body).select().single();
    return jsonResponse({ device: data }, 200, corsOpts);
  }

  // POST /admin-api/devices/sync - trigger manual sync
  if (action === "sync" && method === "POST") {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Chamar a edge function de sync
    const syncRes = await fetch(`${supabaseUrl}/functions/v1/controlid-sync`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    const syncResult = await syncRes.json();
    return jsonResponse(syncResult, 200, corsOpts);
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}
