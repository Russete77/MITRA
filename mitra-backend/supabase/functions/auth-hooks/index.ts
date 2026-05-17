// ============================================================================
// MITRA - Auth Hooks
// ============================================================================
// Hooks para eventos de autenticação: signup, login, password-reset
// Chamado via Supabase Auth Hooks ou manualmente pelo app
//
// Fixes aplicadas:
// - TD-002: Usa shared infrastructure (CORS, Supabase client, response helpers)
// - TD-007: Remove inline welcome email template, chama email-notifications function
// - TD-015: Remove listUsers() call na password-reset, usa email como aggregate_id
// - TD-013: Usa recordEvent() em vez de rpc direto
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  getAuthenticatedUser,
  jsonResponse,
  badRequest,
  unauthorized,
  internalError,
  recordEvent,
  captureException,
  fetchWithRetry,
  validate,
  schemas,
  handleHealthCheck,
} from "../_shared/mod.ts";

serve(async (req: Request) => {
  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  // Handle CORS pre-flight (TD-002)
  const corsResponse = handleCorsOptions(req, "app");
  if (corsResponse) return corsResponse;

  try {
    const supabase = createServiceClient();
    const url = new URL(req.url);
    const action = url.pathname.split("/").pop(); // signup, push-token, onboard, password-reset
    const body = await req.json();
    const requestOrigin = req.headers.get("Origin");

    // Auth: signup/push-token/onboard exigem JWT válido; o user_id é derivado
    // SEMPRE do token (nunca do body) para evitar escrita cross-account.
    // password-reset é pré-autenticação (sem sessão) e só registra evento.
    let authedUserId: string | null = null;
    if (action !== "password-reset") {
      const { user, error: authError } = await getAuthenticatedUser(
        req.headers.get("Authorization"),
      );
      if (authError || !user) {
        return unauthorized("Unauthorized", { corsProfile: "app", requestOrigin });
      }
      authedUserId = user.id;
    }

    switch (action) {
      // ═══════ POST /auth-hooks/signup ═══════
      case "signup": {
        // Validar payload (TD-006)
        const validation = validate(body, schemas.signup);
        if (!validation.valid) {
          return badRequest("Validação falhou", validation.errors, { corsProfile: "app", requestOrigin });
        }

        const { full_name, cpf, phone, email } = body;
        const user_id = authedUserId!;

        // Atualizar perfil (trigger já criou o registro básico)
        await supabase
          .from("profiles")
          .update({ full_name, cpf, phone })
          .eq("id", user_id);

        // Chamar email-notifications function para enviar welcome email (TD-007)
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (supabaseUrl && serviceKey && email) {
          try {
            await fetchWithRetry(`${supabaseUrl}/functions/v1/email-notifications`, {
              method: "POST",
              headers: { Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "welcome",
                user_id,
                data: { email, name: full_name },
              }),
            });
          } catch (emailErr) {
            console.error("[Auth Hooks] Erro ao enviar email de boas-vindas:", emailErr);
            // Não interromper fluxo se email falhar
          }
        }

        // Registrar evento (TD-013: usar recordEvent)
        await recordEvent(supabase, {
          category: "access",
          eventType: "user.signup",
          aggregateType: "user",
          aggregateId: user_id,
          actorId: user_id,
          data: { method: "email", has_cpf: !!cpf },
        });

        // PostHog
        await trackPostHog("user_signup", user_id, { method: "email" });

        return jsonResponse({ ok: true }, 200, { corsProfile: "app", requestOrigin });
      }

      // ═══════ POST /auth-hooks/push-token ═══════
      case "push-token": {
        const { onesignal_player_id, expo_push_token } = body;
        const user_id = authedUserId!;
        await supabase
          .from("notification_preferences")
          .upsert({
            user_id,
            onesignal_player_id: onesignal_player_id || undefined,
            expo_push_token: expo_push_token || undefined,
          }, { onConflict: "user_id" });

        return jsonResponse({ ok: true }, 200, { corsProfile: "app", requestOrigin });
      }

      // ═══════ POST /auth-hooks/onboard ═══════
      case "onboard": {
        const user_id = authedUserId!;
        await supabase
          .from("profiles")
          .update({ onboarded_at: new Date().toISOString() })
          .eq("id", user_id);

        // Registrar evento (TD-013: usar recordEvent)
        await recordEvent(supabase, {
          category: "access",
          eventType: "user.onboarded",
          aggregateType: "user",
          aggregateId: user_id,
        });

        return jsonResponse({ ok: true }, 200, { corsProfile: "app", requestOrigin });
      }

      // ═══════ POST /auth-hooks/password-reset ═══════
      case "password-reset": {
        const { email } = body;
        // Supabase Auth já envia o email padrão
        // TD-015: Não chamar listUsers(). Usar email como aggregate_id
        // para log de evento sem precisar carregar todos os users.
        await recordEvent(supabase, {
          category: "access",
          eventType: "user.password_reset_requested",
          aggregateType: "user",
          aggregateId: email, // usar email como identifier quando user_id não está disponível
          data: { email },
        });

        return jsonResponse({ ok: true }, 200, { corsProfile: "app", requestOrigin });
      }

      default:
        return badRequest("Unknown action", undefined, { corsProfile: "app", requestOrigin });
    }
  } catch (error) {
    console.error("[Auth Hooks] Erro:", error);
    await captureException(error, { functionName: "auth-hooks" });
    return internalError("Internal server error", { corsProfile: "app", requestOrigin: null });
  }
});

/**
 * Registra eventos no PostHog para análise.
 * Função local mantida conforme requisito.
 */
async function trackPostHog(event: string, userId: string, properties: Record<string, unknown> = {}) {
  const phKey = Deno.env.get("POSTHOG_API_KEY");
  const phHost = Deno.env.get("POSTHOG_HOST") || "https://app.posthog.com";
  if (!phKey) return;
  try {
    await fetchWithRetry(`${phHost}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: phKey,
        event,
        distinct_id: userId,
        properties: { ...properties, $lib: "mitra-backend" },
      }),
    });
  } catch (_) { /* non-blocking */ }
}
