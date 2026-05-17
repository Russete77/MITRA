// ============================================================================
// MITRA - Payments Route Handler
// ============================================================================
// Endpoints: GET /payments/{action}, POST /payments/{action}
// ============================================================================

import { jsonResponse, validate, schemas, PAYMENT_DUE_DAYS } from "../../_shared/mod.ts";
import { RouteContext } from "./_types.ts";

export async function handlePayments(ctx: RouteContext): Promise<Response> {
  const { supabase, userId, method, req, action } = ctx;

  // GET /payments or GET /payments/history
  if ((action === "index" || action === "history") && method === "GET") {
    const { data } = await supabase
      .from("payments")
      .select("*")
      .eq("user_id", userId)
      .order("due_date", { ascending: false })
      .limit(50);

    return jsonResponse({ payments: data });
  }

  // GET /payments/pending
  if (action === "pending" && method === "GET") {
    const { data } = await supabase
      .from("payments")
      .select("*")
      .eq("user_id", userId)
      .in("status", ["pending", "overdue"])
      .order("due_date");

    return jsonResponse({ payments: data });
  }

  // POST /payments/create
  if (action === "create" && method === "POST") {
    const body = await req.json();
    const validation = validate(body, schemas.paymentCreate);
    if (!validation.valid) return jsonResponse({ errors: validation.errors }, 400);

    const { subscription_id, method: payMethod } = body;

    // Buscar assinatura e plano
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("*, plans(*)")
      .eq("id", subscription_id)
      .eq("user_id", userId)
      .single();

    if (!sub) return jsonResponse({ error: "Assinatura não encontrada" }, 404);

    // Criar cobrança no Asaas
    const asaasKey = Deno.env.get("ASAAS_API_KEY");
    const asaasEnv = Deno.env.get("ASAAS_ENVIRONMENT") || "sandbox";
    const asaasUrl = asaasEnv === "production"
      ? "https://api.asaas.com/v3"
      : "https://sandbox.asaas.com/api/v3";

    // Buscar ou criar customer no Asaas
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, cpf, phone")
      .eq("id", userId)
      .single();

    const customerRes = await fetch(`${asaasUrl}/customers`, {
      method: "POST",
      headers: { "Content-Type": "application/json", access_token: asaasKey! },
      body: JSON.stringify({
        name: profile!.full_name,
        cpfCnpj: profile!.cpf?.replace(/\D/g, ""),
        phone: profile!.phone,
        externalReference: userId,
      }),
    });
    const customer = await customerRes.json();

    // Criar cobrança
    const billingType = payMethod === "credit_card" ? "CREDIT_CARD"
      : payMethod === "boleto" ? "BOLETO" : "PIX";

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + PAYMENT_DUE_DAYS);

    const paymentRes = await fetch(`${asaasUrl}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", access_token: asaasKey! },
      body: JSON.stringify({
        customer: customer.id,
        billingType,
        value: sub.plans.price,
        dueDate: dueDate.toISOString().split("T")[0],
        description: `MITRA - ${sub.plans.name}`,
        externalReference: userId,
      }),
    });
    const asaasPayment = await paymentRes.json();

    // Salvar no banco
    const { data: payment } = await supabase.from("payments").insert({
      user_id: userId,
      subscription_id,
      amount: sub.plans.price,
      status: "pending",
      method: payMethod,
      due_date: dueDate.toISOString().split("T")[0],
      asaas_payment_id: asaasPayment.id,
      asaas_invoice_url: asaasPayment.invoiceUrl,
      asaas_boleto_url: asaasPayment.bankSlipUrl,
      asaas_pix_code: asaasPayment.pixQrCodeId,
    }).select().single();

    // Buscar QR Code PIX se aplicável
    let pixData = null;
    if (billingType === "PIX" && asaasPayment.id) {
      const pixRes = await fetch(`${asaasUrl}/payments/${asaasPayment.id}/pixQrCode`, {
        headers: { access_token: asaasKey! },
      });
      pixData = await pixRes.json();
    }

    return jsonResponse({ payment, pix: pixData, invoice_url: asaasPayment.invoiceUrl });
  }

  return jsonResponse({ error: "Not found" }, 404);
}
