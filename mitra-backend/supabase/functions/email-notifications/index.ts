// ============================================================================
// MITRA - Email Notifications (via Resend)
// ============================================================================
// Gerencia envio de emails transacionais e marketing
// Tipos: welcome, payment_confirmed, payment_overdue, checkin_summary,
//        subscription_cancelled, face_enrolled, weekly_report, password_reset
// ============================================================================

import { serve } from "std/http/server";
import {
  createServiceClient,
  handleCorsOptions,
  jsonResponse,
  recordEvent,
  captureException,
  fetchWithRetry,
  handleHealthCheck,
} from "../_shared/mod.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";
const FROM_EMAIL = "MITRA Academia <noreply@mitraacademia.com.br>";

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return handleCorsOptions(req, "internal");
  }

  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  const supabase = createServiceClient();

  try {
    const body = await req.json();
    const { type, user_id, data } = body;

    if (!type) {
      return jsonResponse({ error: "Missing email type" }, 400);
    }

    // Se user_id fornecido, buscar dados do perfil
    let userProfile: any = null;
    let userEmail: string | null = null;

    if (user_id) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user_id)
        .single();
      userProfile = profile;

      // Buscar email do auth
      const { data: { user } } = await supabase.auth.admin.getUserById(user_id);
      userEmail = user?.email || null;

      // Verificar preferência de email
      const { data: prefs } = await supabase
        .from("notification_preferences")
        .select("email_enabled")
        .eq("user_id", user_id)
        .single();

      if (prefs && !prefs.email_enabled) {
        return jsonResponse({ success: false, reason: "Email notifications disabled by user" });
      }
    }

    const email = data?.email || userEmail;
    if (!email) {
      return jsonResponse({ error: "No email address available" }, 400);
    }

    const name = userProfile?.full_name || data?.name || "Aluno";

    let subject = "";
    let html = "";

    switch (type) {
      case "welcome":
        subject = `Bem-vindo à MITRA Academia, ${name.split(" ")[0]}! 💪`;
        html = welcomeTemplate(name, data?.gym_name, data?.plan_name);
        break;

      case "payment_confirmed":
        subject = `Pagamento confirmado - R$ ${data?.amount?.toFixed(2)}`;
        html = paymentConfirmedTemplate(name, data?.amount, data?.method, data?.due_date);
        break;

      case "payment_overdue":
        subject = `⚠️ Pagamento em atraso - MITRA Academia`;
        html = paymentOverdueTemplate(name, data?.amount, data?.due_date, data?.days_overdue);
        break;

      case "payment_reminder":
        subject = `Lembrete: Pagamento vence em ${data?.days_until || 3} dias`;
        html = paymentReminderTemplate(name, data?.amount, data?.due_date, data?.pix_code);
        break;

      case "subscription_cancelled":
        subject = `Assinatura cancelada - MITRA Academia`;
        html = subscriptionCancelledTemplate(name, data?.reason, data?.end_date);
        break;

      case "face_enrolled":
        subject = `Check-in facial ativado! 🎉`;
        html = faceEnrolledTemplate(name, data?.gyms_enrolled);
        break;

      case "weekly_summary":
        subject = `Seu resumo semanal - MITRA Academia 📊`;
        html = weeklySummaryTemplate(name, data);
        break;

      case "checkin_milestone":
        subject = `Parabéns! ${data?.milestone} check-ins! 🏆`;
        html = checkinMilestoneTemplate(name, data?.milestone, data?.streak);
        break;

      case "inactivity_alert":
        subject = `Sentimos sua falta na MITRA! 😢`;
        html = inactivityAlertTemplate(name, data?.days_absent, data?.gym_name);
        break;

      case "password_reset":
        subject = `Redefinição de senha - MITRA Academia`;
        html = passwordResetTemplate(name);
        break;

      default:
        return jsonResponse({ error: `Unknown email type: ${type}` }, 400);
    }

    // Enviar via Resend
    const resendResponse = await fetchWithRetry("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [email],
        subject,
        html: wrapInLayout(html),
      }),
    });

    const resendResult = await resendResponse.json();

    if (!resendResponse.ok) {
      console.error("[Email] Resend error:", resendResult);
      return jsonResponse({ error: "Failed to send email", details: resendResult }, 500);
    }

    // Registrar evento via recordEvent
    if (user_id) {
      await recordEvent(supabase, {
        category: "system",
        eventType: "email_sent",
        aggregateType: "user",
        aggregateId: user_id,
        data: { type, subject, resend_id: resendResult.id, to: email },
      });
    }

    return jsonResponse({ success: true, resend_id: resendResult.id });
  } catch (error) {
    console.error("[Email] Erro:", error);
    await captureException(error, { functionName: "email-notifications" });
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});

// ═══════════════════════════════════════════════════════════════
// TEMPLATES DE EMAIL
// ═══════════════════════════════════════════════════════════════

function wrapInLayout(content: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:20px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
  <!-- Header -->
  <tr><td style="background:linear-gradient(135deg,#F5A623,#E67E22);padding:32px;text-align:center;">
    <h1 style="color:#ffffff;margin:0;font-size:28px;font-weight:700;letter-spacing:1px;">MITRA</h1>
    <p style="color:rgba(255,255,255,0.9);margin:4px 0 0;font-size:14px;">Academia</p>
  </td></tr>
  <!-- Content -->
  <tr><td style="padding:32px 40px;">
    ${content}
  </td></tr>
  <!-- Footer -->
  <tr><td style="background:#fafafa;padding:24px 40px;text-align:center;border-top:1px solid #eee;">
    <p style="margin:0;font-size:12px;color:#999;">MITRA Academia - Região dos Lagos, RJ</p>
    <p style="margin:4px 0 0;font-size:12px;color:#999;">
      <a href="https://mitraacademia.com.br" style="color:#F5A623;text-decoration:none;">mitraacademia.com.br</a>
    </p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function welcomeTemplate(name: string, gymName?: string, planName?: string): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Bem-vindo, ${name.split(" ")[0]}! 💪</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      Estamos muito felizes em ter você como parte da família MITRA!
    </p>
    ${gymName ? `<p style="color:#555;line-height:1.6;margin:0 0 8px;"><strong>Unidade:</strong> ${gymName}</p>` : ""}
    ${planName ? `<p style="color:#555;line-height:1.6;margin:0 0 16px;"><strong>Plano:</strong> ${planName}</p>` : ""}
    <div style="background:#FFF8E1;border-radius:8px;padding:20px;margin:20px 0;">
      <h3 style="color:#F5A623;margin:0 0 8px;">Próximos passos:</h3>
      <p style="color:#555;margin:0 0 4px;">1. Baixe o app MITRA na App Store ou Google Play</p>
      <p style="color:#555;margin:0 0 4px;">2. Cadastre seu rosto para check-in facial</p>
      <p style="color:#555;margin:0;">3. Comece a treinar!</p>
    </div>
    <p style="color:#555;line-height:1.6;">Qualquer dúvida, estamos à disposição na recepção.</p>
  `;
}

function paymentConfirmedTemplate(name: string, amount?: number, method?: string, dueDate?: string): string {
  const methodNames: Record<string, string> = { pix: "PIX", credit_card: "Cartão", boleto: "Boleto", cash: "Dinheiro" };
  return `
    <h2 style="color:#333;margin:0 0 16px;">Pagamento Confirmado ✅</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">Olá, ${name.split(" ")[0]}! Seu pagamento foi confirmado com sucesso.</p>
    <div style="background:#E8F5E9;border-radius:8px;padding:20px;margin:16px 0;">
      <p style="margin:0 0 8px;"><strong>Valor:</strong> R$ ${amount?.toFixed(2) || "0.00"}</p>
      <p style="margin:0 0 8px;"><strong>Método:</strong> ${methodNames[method || ""] || method || "N/A"}</p>
      <p style="margin:0;"><strong>Referência:</strong> ${dueDate || "N/A"}</p>
    </div>
    <p style="color:#555;">Bom treino! 💪</p>
  `;
}

function paymentOverdueTemplate(name: string, amount?: number, dueDate?: string, daysOverdue?: number): string {
  return `
    <h2 style="color:#E74C3C;margin:0 0 16px;">Pagamento em Atraso ⚠️</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      Olá, ${name.split(" ")[0]}. Identificamos que seu pagamento está em atraso${daysOverdue ? ` há ${daysOverdue} dias` : ""}.
    </p>
    <div style="background:#FFEBEE;border-radius:8px;padding:20px;margin:16px 0;">
      <p style="margin:0 0 8px;"><strong>Valor:</strong> R$ ${amount?.toFixed(2) || "0.00"}</p>
      <p style="margin:0;"><strong>Vencimento:</strong> ${dueDate || "N/A"}</p>
    </div>
    <p style="color:#555;line-height:1.6;">
      Regularize seu pagamento pelo app ou na recepção para continuar acessando a academia normalmente.
    </p>
  `;
}

function paymentReminderTemplate(name: string, amount?: number, dueDate?: string, pixCode?: string): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Lembrete de Pagamento 📅</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      Olá, ${name.split(" ")[0]}! Seu próximo pagamento está se aproximando.
    </p>
    <div style="background:#FFF8E1;border-radius:8px;padding:20px;margin:16px 0;">
      <p style="margin:0 0 8px;"><strong>Valor:</strong> R$ ${amount?.toFixed(2) || "0.00"}</p>
      <p style="margin:0;"><strong>Vencimento:</strong> ${dueDate || "N/A"}</p>
    </div>
    ${pixCode ? `
    <p style="color:#555;margin:16px 0 8px;">Pague via PIX:</p>
    <div style="background:#f5f5f5;border-radius:4px;padding:12px;word-break:break-all;font-family:monospace;font-size:12px;">${pixCode}</div>
    ` : ""}
  `;
}

function subscriptionCancelledTemplate(name: string, reason?: string, endDate?: string): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Assinatura Cancelada</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      Olá, ${name.split(" ")[0]}. Confirmamos o cancelamento da sua assinatura.
    </p>
    ${endDate ? `<p style="color:#555;margin:0 0 8px;"><strong>Acesso até:</strong> ${endDate}</p>` : ""}
    ${reason ? `<p style="color:#555;margin:0 0 16px;"><strong>Motivo:</strong> ${reason}</p>` : ""}
    <p style="color:#555;line-height:1.6;">
      Sentiremos sua falta! Lembre-se que você pode reativar sua assinatura a qualquer momento pelo app ou na recepção.
    </p>
  `;
}

function faceEnrolledTemplate(name: string, gymsEnrolled?: string[]): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Check-in Facial Ativado! 🎉</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      ${name.split(" ")[0]}, seu cadastro facial foi realizado com sucesso!
    </p>
    ${gymsEnrolled && gymsEnrolled.length > 0 ? `
    <div style="background:#E3F2FD;border-radius:8px;padding:20px;margin:16px 0;">
      <p style="margin:0 0 8px;"><strong>Unidades habilitadas:</strong></p>
      ${gymsEnrolled.map(g => `<p style="margin:0 0 4px;">✅ ${g}</p>`).join("")}
    </div>
    ` : ""}
    <p style="color:#555;line-height:1.6;">
      Agora é só chegar na catraca, olhar para o totem e entrar! Rápido e seguro.
    </p>
  `;
}

function weeklySummaryTemplate(name: string, data?: any): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Seu Resumo Semanal 📊</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">Olá, ${name.split(" ")[0]}! Confira como foi sua semana:</p>
    <div style="display:flex;gap:12px;margin:16px 0;">
      <div style="flex:1;background:#E8F5E9;border-radius:8px;padding:16px;text-align:center;">
        <p style="margin:0;font-size:28px;font-weight:700;color:#27AE60;">${data?.checkins || 0}</p>
        <p style="margin:4px 0 0;font-size:12px;color:#555;">Treinos</p>
      </div>
      <div style="flex:1;background:#FFF8E1;border-radius:8px;padding:16px;text-align:center;">
        <p style="margin:0;font-size:28px;font-weight:700;color:#F5A623;">${data?.streak || 0}</p>
        <p style="margin:4px 0 0;font-size:12px;color:#555;">Sequência</p>
      </div>
      <div style="flex:1;background:#E3F2FD;border-radius:8px;padding:16px;text-align:center;">
        <p style="margin:0;font-size:28px;font-weight:700;color:#3498DB;">${data?.total_minutes || 0}min</p>
        <p style="margin:4px 0 0;font-size:12px;color:#555;">Tempo total</p>
      </div>
    </div>
    <p style="color:#555;line-height:1.6;">Continue assim! Cada treino conta. 💪</p>
  `;
}

function checkinMilestoneTemplate(name: string, milestone?: number, streak?: number): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Marco Alcançado! 🏆</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      Parabéns, ${name.split(" ")[0]}! Você completou <strong>${milestone}</strong> check-ins na MITRA!
    </p>
    ${streak ? `<p style="color:#F5A623;font-size:18px;font-weight:600;">🔥 Sequência atual: ${streak} dias</p>` : ""}
    <p style="color:#555;line-height:1.6;">Sua dedicação é inspiradora. Continue evoluindo!</p>
  `;
}

function inactivityAlertTemplate(name: string, daysAbsent?: number, gymName?: string): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Sentimos sua falta! 😢</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      Olá, ${name.split(" ")[0]}! Notamos que você não treina há ${daysAbsent || "alguns"} dias.
    </p>
    <p style="color:#555;line-height:1.6;">
      ${gymName ? `A equipe da ${gymName} está` : "Estamos"} esperando você! Voltar à rotina é o primeiro passo.
    </p>
    <div style="text-align:center;margin:24px 0;">
      <p style="color:#F5A623;font-size:18px;font-weight:600;">Um dia de cada vez. Vamos juntos! 💪</p>
    </div>
  `;
}

function passwordResetTemplate(name: string): string {
  return `
    <h2 style="color:#333;margin:0 0 16px;">Senha Redefinida</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 16px;">
      Olá, ${name.split(" ")[0]}. Sua senha foi redefinida com sucesso.
    </p>
    <p style="color:#555;line-height:1.6;">
      Se você não solicitou esta alteração, entre em contato imediatamente com a recepção.
    </p>
  `;
}
