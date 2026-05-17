// ============================================================================
// MITRA - Webhook Authentication (TD-009)
// ============================================================================
// Autenticação OBRIGATÓRIA para webhooks.
// - Asaas: HMAC-SHA256 com replay protection (preferido) ou token no header (fallback)
// - Control iD: HMAC-SHA256 (preferido) ou device_id + secret header (fallback)
// ============================================================================

const REPLAY_WINDOW_MS = 5 * 60 * 1000; // 5 minutos

/**
 * Verifica HMAC-SHA256 usando Web Crypto API (Deno).
 * @param body - corpo da requisição como string
 * @param signature - assinatura base64 recebida no header
 * @param secret - segredo compartilhado
 */
async function verifyHmac(body: string, signature: string, secret: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signatureBytes = Uint8Array.from(atob(signature), (c) => c.charCodeAt(0));
  return crypto.subtle.verify("HMAC", key, signatureBytes, encoder.encode(body));
}

/**
 * Valida o webhook Asaas.
 * Preferência: HMAC-SHA256 + timestamp replay protection.
 * Fallback: validação de token no header (retrocompatível).
 */
export async function validateAsaasWebhook(
  req: Request,
  rawBody?: string,
): Promise<{ valid: boolean; error?: string }> {
  const expectedToken = Deno.env.get("ASAAS_WEBHOOK_TOKEN");

  if (!expectedToken) {
    console.error("[Webhook Auth] ASAAS_WEBHOOK_TOKEN não configurado — rejeitando request");
    return { valid: false, error: "Webhook authentication not configured" };
  }

  // --- Caminho preferido: HMAC-SHA256 com replay protection ---
  const hmacSignature = req.headers.get("x-asaas-signature");

  if (hmacSignature) {
    if (!rawBody) {
      return { valid: false, error: "HMAC validation requires raw body" };
    }

    // Replay protection via timestamp
    const timestampHeader = req.headers.get("x-asaas-timestamp");
    if (!timestampHeader) {
      return { valid: false, error: "Missing x-asaas-timestamp header for HMAC validation" };
    }

    const timestampMs = Number(timestampHeader) * 1000; // assume seconds
    if (isNaN(timestampMs)) {
      return { valid: false, error: "Invalid x-asaas-timestamp value" };
    }

    const age = Math.abs(Date.now() - timestampMs);
    if (age > REPLAY_WINDOW_MS) {
      return { valid: false, error: `Request timestamp expired (age: ${Math.round(age / 1000)}s)` };
    }

    try {
      const isValid = await verifyHmac(rawBody, hmacSignature, expectedToken);
      if (!isValid) {
        return { valid: false, error: "Invalid HMAC signature" };
      }
      return { valid: true };
    } catch (err) {
      console.error("[Webhook Auth] Erro ao verificar HMAC Asaas:", err);
      return { valid: false, error: "HMAC verification failed" };
    }
  }

  // --- Fallback: validação por token (retrocompatível) ---
  const receivedToken = req.headers.get("asaas-access-token");

  if (!receivedToken) {
    return { valid: false, error: "Missing asaas-access-token header" };
  }

  if (receivedToken !== expectedToken) {
    return { valid: false, error: "Invalid webhook token" };
  }

  return { valid: true };
}

/**
 * Valida requisições de dispositivos Control iD.
 * Verifica se o device_id existe no banco e se o IP é conhecido.
 */
export async function validateControlidWebhook(
  req: Request,
  supabase: any,
  deviceId: string | undefined,
  rawBody?: string,
): Promise<{ valid: boolean; error?: string; device?: any }> {
  // Token de autenticação compartilhado entre backend e dispositivos
  const webhookSecret = Deno.env.get("CONTROLID_WEBHOOK_SECRET");

  if (!webhookSecret) {
    console.error("[Webhook Auth] CONTROLID_WEBHOOK_SECRET não configurado — rejeitando request");
    return { valid: false, error: "Control iD webhook authentication not configured" };
  }

  // --- Caminho preferido: HMAC-SHA256 ---
  const hmacSignature = req.headers.get("x-controlid-hmac");

  if (hmacSignature) {
    if (!rawBody) {
      return { valid: false, error: "HMAC validation requires raw body" };
    }

    try {
      const isValid = await verifyHmac(rawBody, hmacSignature, webhookSecret);
      if (!isValid) {
        return { valid: false, error: "Invalid Control iD HMAC signature" };
      }
    } catch (err) {
      console.error("[Webhook Auth] Erro ao verificar HMAC Control iD:", err);
      return { valid: false, error: "HMAC verification failed" };
    }
  } else {
    // --- Fallback: secret header (retrocompatível) ---
    const receivedSecret = req.headers.get("x-controlid-secret")
      || req.headers.get("authorization")?.replace("Bearer ", "");

    if (receivedSecret !== webhookSecret) {
      return { valid: false, error: "Invalid Control iD webhook secret" };
    }
  }

  if (!deviceId) {
    return { valid: false, error: "Missing device_id in payload" };
  }

  // Verificar se dispositivo existe no banco
  const { data: device, error } = await supabase
    .from("controlid_devices")
    .select("*, gym:gyms(*)")
    .eq("device_id", deviceId)
    .single();

  if (error || !device) {
    return { valid: false, error: `Unknown device: ${deviceId}` };
  }

  // Verificar IP do dispositivo (se disponível no request)
  const requestIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip");

  if (requestIp && device.device_ip && requestIp !== device.device_ip) {
    console.warn(
      `[Webhook Auth] IP mismatch para device ${deviceId}: esperado ${device.device_ip}, recebido ${requestIp}`,
    );
    // Log mas não bloqueia (IPs podem mudar com NAT)
  }

  return { valid: true, device };
}
