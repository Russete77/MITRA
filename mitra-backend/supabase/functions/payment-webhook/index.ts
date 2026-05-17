// ============================================================================
// MITRA - Asaas Payment Webhook
// ============================================================================
// Recebe eventos de pagamento do Asaas (PIX, Boleto, Cartão)
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  jsonResponse,
  unauthorized,
  validate,
  schemas,
  validateAsaasWebhook,
  recordEvent,
  captureException,
  handleHealthCheck,
} from "../_shared/mod.ts";

// Tipos Asaas
interface AsaasWebhookEvent {
  event: string;
  payment?: {
    id: string;
    customer: string;
    value: number;
    netValue: number;
    status: string;
    billingType: string;
    dueDate: string;
    paymentDate?: string;
    invoiceUrl?: string;
    bankSlipUrl?: string;
    pixQrCodeId?: string;
    externalReference?: string; // user_id do Supabase
  };
}

serve(async (req: Request) => {
  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  if (req.method === "OPTIONS") {
    return handleCorsOptions(req, "webhook");
  }

  try {
    const supabase = createServiceClient();

    // Ler body como texto para HMAC validation e depois parsear
    const rawBody = await req.text();

    // Validar token do Asaas (OBRIGATÓRIO) — suporta HMAC-SHA256 e token fallback
    const authValidation = await validateAsaasWebhook(req, rawBody);
    if (!authValidation.valid) {
      return unauthorized(authValidation.error || "Invalid webhook token");
    }

    const event: AsaasWebhookEvent = JSON.parse(rawBody);

    // Validar schema básico do webhook
    const validation = validate(event, schemas.asaasWebhook);
    if (!validation.valid) {
      return jsonResponse({ error: "Invalid payload", details: validation.errors }, 400, {
        corsProfile: "webhook",
      });
    }

    console.log("[Asaas Webhook]", event.event, event.payment?.id);

    if (!event.payment) {
      return jsonResponse({ ok: true }, 200, { corsProfile: "webhook" });
    }

    const payment = event.payment;
    const userId = payment.externalReference;

    // Mapear status Asaas → MITRA
    const statusMap: Record<string, string> = {
      PENDING: "pending",
      CONFIRMED: "confirmed",
      RECEIVED: "confirmed",
      OVERDUE: "overdue",
      REFUNDED: "refunded",
      REFUND_REQUESTED: "refunded",
      DELETED: "failed",
    };

    const mitraStatus = statusMap[payment.status] || "pending";

    // Mapear método de pagamento
    const methodMap: Record<string, string> = {
      BOLETO: "boleto",
      CREDIT_CARD: "credit_card",
      PIX: "pix",
      UNDEFINED: "pix",
    };
    const method = methodMap[payment.billingType] || "pix";

    // Upsert do pagamento
    const { data: paymentRecord } = await supabase
      .from("payments")
      .upsert({
        asaas_payment_id: payment.id,
        user_id: userId,
        amount: payment.value,
        status: mitraStatus,
        method,
        due_date: payment.dueDate,
        paid_at: payment.paymentDate || null,
        asaas_invoice_url: payment.invoiceUrl,
        asaas_boleto_url: payment.bankSlipUrl,
      }, { onConflict: "asaas_payment_id" })
      .select()
      .single();

    // Ações baseadas no evento
    switch (event.event) {
      case "PAYMENT_CONFIRMED":
      case "PAYMENT_RECEIVED": {
        // Pagamento confirmado - ativar/manter assinatura
        if (userId) {
          await supabase
            .from("subscriptions")
            .update({ status: "active" })
            .eq("user_id", userId)
            .in("status", ["pending", "paused"]);

          // Notificação
          await supabase.from("notifications").insert({
            user_id: userId,
            title: "Pagamento confirmado!",
            body: `Pagamento de R$ ${payment.value.toFixed(2)} confirmado via ${method}.`,
            type: "payment",
            data: { payment_id: paymentRecord?.id, amount: payment.value },
            sent_via: ["push"],
          });

          // Evento
          await recordEvent(supabase, {
            category: "payment",
            eventType: "payment.completed",
            aggregateType: "payment",
            aggregateId: paymentRecord?.id || userId,
            actorId: userId,
            data: { amount: payment.value, method, asaas_id: payment.id },
          });
        }
        break;
      }

      case "PAYMENT_OVERDUE": {
        // Pagamento vencido
        if (userId) {
          await supabase.from("notifications").insert({
            user_id: userId,
            title: "Pagamento vencido",
            body: `Sua mensalidade de R$ ${payment.value.toFixed(2)} venceu. Regularize pelo app para manter seu acesso.`,
            type: "payment",
            data: { payment_id: paymentRecord?.id },
            sent_via: ["push", "email"],
          });

          await recordEvent(supabase, {
            category: "payment",
            eventType: "payment.overdue",
            aggregateType: "payment",
            aggregateId: paymentRecord?.id || userId,
            actorId: userId,
            data: { amount: payment.value, due_date: payment.dueDate },
          });
        }
        break;
      }

      case "PAYMENT_REFUNDED": {
        if (userId) {
          await recordEvent(supabase, {
            category: "payment",
            eventType: "payment.refunded",
            aggregateType: "payment",
            aggregateId: paymentRecord?.id || userId,
            actorId: userId,
            data: { amount: payment.value },
          });
        }
        break;
      }
    }

    return jsonResponse({ ok: true, payment_id: paymentRecord?.id }, 200, {
      corsProfile: "webhook",
    });

  } catch (error) {
    console.error("[Asaas Webhook] Erro:", error);
    await captureException(error, { functionName: "payment-webhook" });
    return jsonResponse({ error: "Internal server error" }, 500, {
      corsProfile: "webhook",
    });
  }
});
