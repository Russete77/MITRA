// ============================================================================
// MITRA - Process Overdue Payments (Cron Edge Function)
// ============================================================================
// Executado diariamente às 08:00 via pg_cron
// - Marca pagamentos vencidos como overdue
// - Bloqueia acesso de inadimplentes nos dispositivos Control iD
// - Envia notificações push e email
// - Pausa assinaturas com > 15 dias de atraso
// ============================================================================

import { serve } from "std/http/server";
import {
  createServiceClient,
  handleCorsOptions,
  jsonResponse,
  recordEvent,
  captureException,
  fetchWithRetry,
  SUBSCRIPTION_PAUSE_THRESHOLD_DAYS,
  PAYMENT_REMINDER_DAYS_BEFORE,
  handleHealthCheck,
  requireServiceAuth,
} from "../_shared/mod.ts";

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return handleCorsOptions(req, "internal");
  }

  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  // Internal-only: cron / server-to-server credentials required
  const authError = requireServiceAuth(req);
  if (authError) return authError;

  const supabase = createServiceClient();
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  try {
    const today = new Date().toISOString().split("T")[0];
    const results = {
      marked_overdue: 0,
      notifications_sent: 0,
      subscriptions_paused: 0,
      devices_blocked: 0,
      reminders_sent: 0,
    };

    // ═══════════════════════════════════════════════════════
    // 1. Marcar pagamentos pendentes vencidos como overdue
    // ═══════════════════════════════════════════════════════
    const { data: overduePayments, error: overdueErr } = await supabase
      .from("payments")
      .update({ status: "overdue" })
      .eq("status", "pending")
      .lt("due_date", today)
      .select("id, user_id, amount, due_date, subscription_id");

    if (overdueErr) console.error("[Overdue] Erro ao marcar:", overdueErr);
    results.marked_overdue = overduePayments?.length || 0;

    // Notificar cada usuário com pagamento recém-vencido
    for (const payment of overduePayments || []) {
      const daysOverdue = Math.floor(
        (new Date(today).getTime() - new Date(payment.due_date).getTime()) / 86400000
      );

      // Push notification
      await supabase.from("notifications").insert({
        user_id: payment.user_id,
        title: "Pagamento em atraso",
        body: `Seu pagamento de R$ ${payment.amount.toFixed(2)} venceu há ${daysOverdue} dia(s). Regularize para manter o acesso.`,
        type: "payment_overdue",
        data: { payment_id: payment.id, amount: payment.amount, days_overdue: daysOverdue },
      });

      // Email notification
      try {
        await fetchWithRetry(`${supabaseUrl}/functions/v1/email-notifications`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: "payment_overdue",
            user_id: payment.user_id,
            data: {
              amount: payment.amount,
              due_date: payment.due_date,
              days_overdue: daysOverdue,
            },
          }),
        });
      } catch (e) {
        console.error("[Overdue] Erro email:", e);
      }

      // Evento
      await recordEvent(supabase, {
        category: "payment",
        eventType: "payment_overdue",
        aggregateType: "payment",
        aggregateId: payment.id,
        data: { user_id: payment.user_id, amount: payment.amount, days_overdue: daysOverdue },
      });

      results.notifications_sent++;
    }

    // ═══════════════════════════════════════════════════════
    // 2. Pausar assinaturas com > SUBSCRIPTION_PAUSE_THRESHOLD_DAYS dias de atraso
    // ═══════════════════════════════════════════════════════
    const pauseThresholdDate = new Date(
      Date.now() - SUBSCRIPTION_PAUSE_THRESHOLD_DAYS * 86400000
    ).toISOString().split("T")[0];

    const { data: longOverdue } = await supabase
      .from("payments")
      .select("user_id, subscription_id")
      .eq("status", "overdue")
      .lt("due_date", pauseThresholdDate)
      .not("subscription_id", "is", null);

    const subsToPause = [...new Set((longOverdue || []).map(p => p.subscription_id))];

    for (const subId of subsToPause) {
      const { error } = await supabase
        .from("subscriptions")
        .update({ status: "paused", paused_at: new Date().toISOString() })
        .eq("id", subId)
        .eq("status", "active");

      if (!error) results.subscriptions_paused++;
    }

    // ═══════════════════════════════════════════════════════
    // 3. Bloquear usuários inadimplentes nos Control iD
    // ═══════════════════════════════════════════════════════
    const usersToBlock = [...new Set((overduePayments || []).map(p => p.user_id))];

    for (const userId of usersToBlock) {
      // Verificar se tem controlid_user_id
      const { data: profile } = await supabase
        .from("profiles")
        .select("controlid_user_id")
        .eq("id", userId)
        .single();

      if (profile?.controlid_user_id) {
        // O bloqueio real acontece no controlid-sync que roda a cada 5min
        // Aqui marcamos o usuário para bloqueio
        await recordEvent(supabase, {
          category: "controlid",
          eventType: "user_block_requested",
          aggregateType: "user",
          aggregateId: userId,
          data: { controlid_user_id: profile.controlid_user_id, reason: "payment_overdue" },
        });
        results.devices_blocked++;
      }
    }

    // ═══════════════════════════════════════════════════════
    // 4. Enviar lembretes para pagamentos que vencem em PAYMENT_REMINDER_DAYS_BEFORE dias
    // ═══════════════════════════════════════════════════════
    const reminderDate = new Date(
      Date.now() + PAYMENT_REMINDER_DAYS_BEFORE * 86400000
    ).toISOString().split("T")[0];

    const { data: upcomingPayments } = await supabase
      .from("payments")
      .select("id, user_id, amount, due_date, asaas_pix_code")
      .eq("status", "pending")
      .eq("due_date", reminderDate);

    for (const payment of upcomingPayments || []) {
      await supabase.from("notifications").insert({
        user_id: payment.user_id,
        title: "Pagamento próximo",
        body: `Seu pagamento de R$ ${payment.amount.toFixed(2)} vence em ${PAYMENT_REMINDER_DAYS_BEFORE} dias (${payment.due_date}).`,
        type: "payment_reminder",
        data: { payment_id: payment.id, amount: payment.amount },
      });

      try {
        await fetchWithRetry(`${supabaseUrl}/functions/v1/email-notifications`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: "payment_reminder",
            user_id: payment.user_id,
            data: {
              amount: payment.amount,
              due_date: payment.due_date,
              days_until: PAYMENT_REMINDER_DAYS_BEFORE,
              pix_code: payment.asaas_pix_code,
            },
          }),
        });
      } catch (e) {
        console.error("[Reminder] Erro email:", e);
      }

      results.reminders_sent++;
    }

    // ═══════════════════════════════════════════════════════
    // 5. Registrar execução
    // ═══════════════════════════════════════════════════════
    await recordEvent(supabase, {
      category: "system",
      eventType: "overdue_processing_completed",
      aggregateType: "system",
      aggregateId: "payments",
      data: results,
    });

    console.log("[Process Overdue] Resultados:", results);

    return jsonResponse({ success: true, ...results });
  } catch (error) {
    console.error("[Process Overdue] Erro:", error);
    await captureException(error, { functionName: "process-overdue" });
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});
