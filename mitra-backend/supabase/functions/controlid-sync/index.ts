// ============================================================================
// MITRA - Control iD Sync Service
// ============================================================================
// Sincroniza dados entre Supabase e dispositivos Control iD
// Chamado via pg_cron a cada 5 minutos
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  jsonResponse,
  ControlIdClient,
  recordEvent,
  captureException,
  DEVICE_BLOCK_THRESHOLD_DAYS,
  CONTROLID_USER_ID_MIN,
  CONTROLID_USER_ID_MAX,
  handleHealthCheck,
  requireServiceAuth,
} from "../_shared/mod.ts";

// ═══════════════════════════════════════════════════════════
// MAIN HANDLER
// ═══════════════════════════════════════════════════════════

serve(async (req: Request) => {
  // Handle CORS for internal cron functions
  const corsResponse = handleCorsOptions(req, "internal");
  if (corsResponse) return corsResponse;

  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  // Internal-only: cron / server-to-server credentials required
  const authError = requireServiceAuth(req);
  if (authError) return authError;

  try {
    const supabase = createServiceClient();

    // Buscar todos os dispositivos Control iD configurados
    const { data: devices, error } = await supabase
      .from("controlid_devices")
      .select("*, gym:gyms(id, name)")
      .not("device_ip", "is", null);

    if (error || !devices) {
      return jsonResponse({ error: "Falha ao buscar dispositivos" }, 500, { corsProfile: "internal" });
    }

    const results = [];

    for (const device of devices) {
      const client = new ControlIdClient(device.device_ip);
      const result: Record<string, unknown> = {
        device_id: device.device_id,
        gym: device.gym?.name,
        status: "unknown",
      };

      try {
        // 1. Login no dispositivo
        const logged = await client.login();
        if (!logged) {
          result.status = "offline";
          await supabase
            .from("controlid_devices")
            .update({ status: "offline" })
            .eq("id", device.id);

          // Registrar evento de dispositivo offline
          await recordEvent(supabase, {
            category: "controlid",
            eventType: "controlid.device_offline",
            aggregateType: "device",
            aggregateId: device.id,
            data: { device_ip: device.device_ip, gym_name: device.gym?.name },
            gymId: device.gym_id,
          });

          results.push(result);
          continue;
        }

        // 2. Obter info do sistema
        const sysInfo = await client.getSystemInfo();
        result.status = "online";
        result.firmware = sysInfo.firmware_version;
        result.users_count = sysInfo.users_count;

        // 3. Atualizar dados do dispositivo no Supabase
        await supabase
          .from("controlid_devices")
          .update({
            status: "online",
            firmware_version: sysInfo.firmware_version,
            mac_address: sysInfo.mac_address,
            serial_number: sysInfo.serial_number,
            ram_total_mb: sysInfo.ram_size,
            ram_used_mb: sysInfo.ram_used,
            flash_total_mb: sysInfo.flash_size,
            flash_used_mb: sysInfo.flash_used,
            uptime_seconds: sysInfo.uptime,
            users_count: sysInfo.users_count,
            last_sync: new Date().toISOString(),
            last_heartbeat: new Date().toISOString(),
          })
          .eq("id", device.id);

        // 4. Sincronizar novos usuários (Supabase → Control iD)
        const syncedUsers = await syncNewUsers(supabase, client, device);
        result.synced_users = syncedUsers;

        // 5. Sincronizar bloqueios por inadimplência
        const blockedUsers = await syncBlockedUsers(supabase, client, device);
        result.blocked_users = blockedUsers;

        // 6. Registrar sync completo
        await recordEvent(supabase, {
          category: "system",
          eventType: "sync.completed",
          aggregateType: "device",
          aggregateId: device.id,
          data: {
            synced_users: syncedUsers,
            blocked_users: blockedUsers,
            firmware: sysInfo.firmware_version,
          },
          gymId: device.gym_id,
        });

      } catch (err) {
        result.status = "error";
        result.error = String(err);
        console.error(`[Sync] Erro no dispositivo ${device.device_ip}:`, err);
      }

      results.push(result);
    }

    return jsonResponse({ synced_at: new Date().toISOString(), devices: results }, 200, { corsProfile: "internal" });

  } catch (error) {
    console.error("[Sync] Erro geral:", error);
    await captureException(error, { functionName: "controlid-sync" });
    return jsonResponse({ error: "Internal server error" }, 500, { corsProfile: "internal" });
  }
});

// ═══════════════════════════════════════════════════════════
// SYNC FUNCTIONS
// ═══════════════════════════════════════════════════════════

// Sincronizar novos usuários que precisam ser cadastrados no dispositivo
async function syncNewUsers(supabase: any, client: ControlIdClient, device: any): Promise<number> {
  // Buscar usuários com face enrolled mas sem controlid_user_id
  // OU usuários do plano total que precisam ser replicados para este dispositivo
  const { data: usersToSync } = await supabase
    .from("profiles")
    .select(`
      id, full_name, controlid_user_id, face_enrolled,
      subscriptions!inner(plan_id, home_gym_id, status, plans!inner(multi_gym_access))
    `)
    .eq("subscriptions.status", "active")
    .or(`subscriptions.home_gym_id.eq.${device.gym_id},subscriptions.plans.multi_gym_access.eq.true`);

  if (!usersToSync) return 0;

  let synced = 0;

  for (const user of usersToSync) {
    // Verificar se já existe no dispositivo
    if (user.controlid_user_id) {
      const existsOnDevice = await client.loadObjects("users", ["id"], {
        users: { id: user.controlid_user_id },
      });
      if (existsOnDevice?.users?.length > 0) continue;
    }

    // Criar no dispositivo se necessário
    try {
      let ctrlId = user.controlid_user_id;

      // Gerar ID atômico via sequence do PostgreSQL (elimina risco de colisão)
      if (!ctrlId) {
        const { data: seqResult } = await supabase.rpc("next_controlid_user_id");
        ctrlId = seqResult;
      }

      if (!ctrlId) {
        console.error(`[Sync] Falha ao gerar controlid_user_id para ${user.full_name}`);
        continue;
      }

      await client.createObjects("users", [{
        id: ctrlId,
        name: user.full_name,
        registration: user.id, // UUID do Supabase como referência
      }]);

      // Atualizar controlid_user_id no Supabase se era novo
      if (!user.controlid_user_id) {
        await supabase
          .from("profiles")
          .update({ controlid_user_id: ctrlId })
          .eq("id", user.id);
      }

      synced++;
    } catch (err) {
      console.error(`[Sync] Erro ao criar usuário ${user.full_name}:`, err);
    }
  }

  return synced;
}

// Sincronizar bloqueios de inadimplentes nos dispositivos
async function syncBlockedUsers(supabase: any, client: ControlIdClient, device: any): Promise<number> {
  // Buscar usuários com pagamentos vencidos há mais de DEVICE_BLOCK_THRESHOLD_DAYS dias
  const { data: overdueUsers } = await supabase
    .from("payments")
    .select("user_id, profiles!inner(controlid_user_id)")
    .eq("status", "overdue")
    .lt("due_date", new Date(Date.now() - DEVICE_BLOCK_THRESHOLD_DAYS * 86400000).toISOString().split("T")[0])
    .not("profiles.controlid_user_id", "is", null);

  if (!overdueUsers) return 0;

  let blocked = 0;

  for (const payment of overdueUsers) {
    try {
      // Desativar usuário no dispositivo (end_time no passado)
      await client.modifyObjects(
        "users",
        { end_time: Math.floor(Date.now() / 1000) - 86400 }, // ontem
        { users: { id: payment.profiles.controlid_user_id } }
      );
      blocked++;
    } catch (err) {
      console.error(`[Sync] Erro ao bloquear usuário:`, err);
    }
  }

  return blocked;
}
