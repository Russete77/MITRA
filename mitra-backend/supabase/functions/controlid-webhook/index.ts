// ============================================================================
// MITRA - Control iD Webhook Handler
// ============================================================================
// Recebe eventos de identificação facial dos totens Control iD
// Modo Pro: dispositivo identifica localmente, servidor autoriza
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  jsonResponse,
  validateControlidWebhook,
  validate,
  schemas,
  recordEvent,
  captureException,
  handleHealthCheck,
} from "../_shared/mod.ts";

// Tipos
interface ControlIdEvent {
  device_id?: string;
  portal_id?: number;
  user_id?: number; // controlid_user_id
  event_type?: string;
  timestamp?: string;
  photo?: string; // base64 opcional
  direction?: string; // 'in' | 'out'
  confidence?: number;
}

interface AccessResponse {
  authorized: boolean;
  reason?: string;
  user_id?: string;
  user_name?: string;
  plan?: string;
  avatar_url?: string;
  home_gym_id?: string;
  overdue_count?: number;
}

serve(async (req: Request) => {
  // CORS preflight
  const corsResponse = handleCorsOptions(req, "webhook");
  if (corsResponse) return corsResponse;

  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  try {
    // Inicializar Supabase com service role (acesso total)
    const supabase = createServiceClient();

    // Ler body como texto para HMAC validation e depois parsear
    const rawBody = await req.text();

    // Parse do payload do Control iD
    const payload: ControlIdEvent = JSON.parse(rawBody);
    console.log("[Control iD Webhook] Evento recebido:", JSON.stringify(payload));

    // Validar payload e device (TD-009: MANDATORY auth)
    const validationResult = validate(payload, schemas.controlidWebhook);
    if (!validationResult.valid) {
      console.error("[Control iD] Validação falhou:", validationResult.errors);
      return jsonResponse({ authorized: false, reason: "invalid_payload" }, 400, { corsProfile: "webhook" });
    }

    const authResult = await validateControlidWebhook(req, supabase, payload.device_id, rawBody);
    if (!authResult.valid) {
      console.error("[Control iD] Autenticação falhou:", authResult.error);
      return jsonResponse({ authorized: false, reason: "unauthorized" }, 401, { corsProfile: "webhook" });
    }

    const device = authResult.device;

    // Atualizar heartbeat do dispositivo
    await supabase
      .from("controlid_devices")
      .update({ last_heartbeat: new Date().toISOString(), status: "online" })
      .eq("id", device.id);

    const gymId = device.gym_id!;

    // ═══════════════════════════════════════════════════════════
    // EVENTO DE IDENTIFICAÇÃO (Modo Pro)
    // Dispositivo identificou face localmente, pede autorização
    // ═══════════════════════════════════════════════════════════
    if (payload.event_type === "identification" && payload.user_id) {
      // Validar acesso via function SQL
      const { data: accessResult, error: accessError } = await supabase
        .rpc("validate_access", {
          p_controlid_user_id: payload.user_id,
          p_gym_id: gymId,
        });

      if (accessError) {
        console.error("[Control iD] Erro ao validar acesso:", accessError);
        return jsonResponse({ authorized: false, reason: "validation_error" }, 500, { corsProfile: "webhook" });
      }

      const access: AccessResponse = accessResult;

      // Log do evento no controlid_event_log
      await supabase.from("controlid_event_log").insert({
        device_id: device.id,
        gym_id: gymId,
        controlid_user_id: payload.user_id,
        user_id: access.user_id || null,
        event_type: payload.event_type,
        portal_id: payload.portal_id,
        direction: payload.direction || "in",
        confidence: payload.confidence,
        authorized: access.authorized,
        denial_reason: access.reason || null,
        raw_payload: payload,
      });

      if (access.authorized) {
        // ═══════════ ACESSO AUTORIZADO ═══════════
        // Processar check-in
        const { data: checkinId } = await supabase.rpc("process_checkin", {
          p_user_id: access.user_id,
          p_gym_id: gymId,
          p_controlid_device_id: payload.device_id,
          p_controlid_event_id: `${payload.device_id}-${Date.now()}`,
        });

        // Atualizar streak
        await supabase.rpc("update_user_streak", { p_user_id: access.user_id });

        // Enviar push notification (OneSignal)
        await sendPushNotification(supabase, access.user_id!, {
          title: "Check-in confirmado!",
          body: `Entrada registrada na ${device.gym.name}. Bom treino!`,
          type: "checkin",
          data: { gym_id: gymId, checkin_id: checkinId },
        });

        // Criar notificação no banco
        await supabase.from("notifications").insert({
          user_id: access.user_id,
          title: "Check-in confirmado!",
          body: `Entrada na ${device.gym.name} às ${new Date().toLocaleTimeString("pt-BR")}`,
          type: "checkin",
          data: { gym_id: gymId },
          sent_via: ["push"],
        });

        console.log(`[Control iD] AUTORIZADO: ${access.user_name} na ${device.gym.name}`);

        // Resposta para o dispositivo Control iD (exibir no display)
        return jsonResponse(
          {
            authorized: true,
            user_name: access.user_name,
            user_id: access.user_id,
            message: `Bem-vindo, ${access.user_name?.split(" ")[0]}!`,
          },
          200,
          { corsProfile: "webhook" }
        );

      } else {
        // ═══════════ ACESSO NEGADO ═══════════
        const reasonMessages: Record<string, string> = {
          user_not_found: "Usuário não cadastrado",
          no_active_subscription: "Assinatura inativa",
          wrong_gym: "Plano não permite acesso a esta unidade",
          overdue_payments: "Pagamentos pendentes",
        };

        const message = reasonMessages[access.reason || ""] || "Acesso negado";

        // Push notification de acesso negado
        if (access.user_id) {
          const notifBody = access.reason === "wrong_gym"
            ? `Seu plano não inclui a ${device.gym.name}. Faça upgrade para o Plano Total!`
            : access.reason === "overdue_payments"
            ? `Você tem ${access.overdue_count} pagamento(s) pendente(s). Regularize pelo app.`
            : `Acesso negado na ${device.gym.name}. Verifique sua situação no app.`;

          await sendPushNotification(supabase, access.user_id, {
            title: "Acesso negado",
            body: notifBody,
            type: "access_denied",
            data: { gym_id: gymId, reason: access.reason },
          });

          await supabase.from("notifications").insert({
            user_id: access.user_id,
            title: "Acesso negado",
            body: notifBody,
            type: "access_denied",
            data: { gym_id: gymId, reason: access.reason },
            sent_via: ["push"],
          });

          // Registrar evento
          await recordEvent(supabase, {
            category: "access",
            eventType: "user.access_denied",
            aggregateType: "user",
            aggregateId: access.user_id!,
            actorId: access.user_id,
            data: { reason: access.reason, gym_id: gymId, device_id: payload.device_id },
            gymId: gymId,
          });
        }

        console.log(`[Control iD] NEGADO: ${access.user_name || "desconhecido"} - ${access.reason}`);

        return jsonResponse(
          {
            authorized: false,
            message,
            reason: access.reason,
          },
          200,
          { corsProfile: "webhook" }
        );
      }
    }

    // ═══════════════════════════════════════════════════════════
    // EVENTO DE SAÍDA (check-out)
    // ═══════════════════════════════════════════════════════════
    if (payload.direction === "out" && payload.user_id) {
      // Buscar usuário
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("controlid_user_id", payload.user_id)
        .single();

      if (profile) {
        // Fechar último check-in aberto
        const { data: openCheckin } = await supabase
          .from("check_ins")
          .select("id, checked_in_at")
          .eq("user_id", profile.id)
          .eq("gym_id", gymId)
          .is("checked_out_at", null)
          .order("checked_in_at", { ascending: false })
          .limit(1)
          .single();

        if (openCheckin) {
          const duration = Math.round(
            (Date.now() - new Date(openCheckin.checked_in_at).getTime()) / 60000
          );

          await supabase
            .from("check_ins")
            .update({ checked_out_at: new Date().toISOString(), duration_minutes: duration })
            .eq("id", openCheckin.id);

          // Decrementar ocupação
          await supabase.rpc("update_gym_occupancy", { p_gym_id: gymId, p_direction: "out" });

          // Registrar evento
          await recordEvent(supabase, {
            category: "access",
            eventType: "user.checked_out",
            aggregateType: "user",
            aggregateId: profile.id,
            data: { gym_id: gymId, duration_minutes: duration },
            gymId: gymId,
          });
        }
      }

      return jsonResponse({ authorized: true, message: "Saída registrada" }, 200, { corsProfile: "webhook" });
    }

    // ═══════════════════════════════════════════════════════════
    // EVENTO DE MUDANÇA DE MODO (contingência)
    // ═══════════════════════════════════════════════════════════
    if (payload.event_type === "mode_change") {
      const newStatus = payload.direction === "contingency" ? "contingency" : "online";

      await supabase
        .from("controlid_devices")
        .update({ status: newStatus })
        .eq("id", device.id);

      await recordEvent(supabase, {
        category: "controlid",
        eventType: `controlid.${newStatus === "contingency" ? "contingency_activated" : "device_online"}`,
        aggregateType: "device",
        aggregateId: device.id,
        data: { device_id: payload.device_id, gym_name: device.gym.name },
        gymId: gymId,
      });

      console.log(`[Control iD] Modo alterado: ${device.gym.name} -> ${newStatus}`);
      return jsonResponse({ ok: true }, 200, { corsProfile: "webhook" });
    }

    // Evento não reconhecido - log e aceita
    console.log("[Control iD] Evento não tratado:", payload.event_type);
    return jsonResponse({ ok: true }, 200, { corsProfile: "webhook" });

  } catch (error) {
    console.error("[Control iD Webhook] Erro:", error);
    await captureException(error, { functionName: "controlid-webhook" });
    return jsonResponse({ error: "Internal server error" }, 500, { corsProfile: "webhook" });
  }
});

// ═══════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════

async function sendPushNotification(
  supabase: any,
  userId: string,
  notification: { title: string; body: string; type: string; data?: Record<string, unknown> }
) {
  try {
    // Buscar preferências e token
    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("push_enabled, onesignal_player_id, expo_push_token")
      .eq("user_id", userId)
      .single();

    if (!prefs?.push_enabled) return;

    // Verificar preferência por tipo
    const typePrefs: Record<string, string> = {
      checkin: "checkin_confirmation",
      access_denied: "access_denied_alert",
      payment: "payment_reminder",
    };
    const prefKey = typePrefs[notification.type];
    if (prefKey && prefs[prefKey] === false) return;

    const onesignalAppId = Deno.env.get("ONESIGNAL_APP_ID");
    const onesignalApiKey = Deno.env.get("ONESIGNAL_API_KEY");

    if (!onesignalAppId || !onesignalApiKey || !prefs.onesignal_player_id) return;

    // Enviar via OneSignal
    await fetch("https://onesignal.com/api/v1/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${onesignalApiKey}`,
      },
      body: JSON.stringify({
        app_id: onesignalAppId,
        include_player_ids: [prefs.onesignal_player_id],
        headings: { en: notification.title },
        contents: { en: notification.body },
        data: notification.data || {},
      }),
    });
  } catch (error) {
    console.error("[Push] Erro ao enviar notificação:", error);
  }
}
