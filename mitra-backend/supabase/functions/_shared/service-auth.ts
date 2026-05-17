// ============================================================================
// MITRA - Service / Cron Authentication
// ============================================================================
// Guard para funções invocadas por pg_cron ou internamente (server-to-server).
// As cron jobs (migration 00002) chamam com:
//   Authorization: Bearer <app.service_role_key>
// Aceitamos também um CRON_SECRET dedicado, se configurado.
// Fail-closed: se nenhum segredo estiver configurado, rejeita.
// ============================================================================

import { unauthorized, forbidden } from "./response.ts";
import { getAuthenticatedUser } from "./supabase.ts";
import { STAFF_ROLES } from "./constants.ts";

/**
 * Comparação de strings em tempo constante (mitiga timing attacks).
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

/**
 * Verifica se a requisição é uma chamada interna autorizada (cron / server).
 *
 * @returns `null` se autorizado, ou uma `Response` 401 se não.
 */
export function requireServiceAuth(req: Request): Response | null {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cronSecret = Deno.env.get("CRON_SECRET");

  if (!serviceKey && !cronSecret) {
    console.error("[Service Auth] Nenhum segredo configurado — rejeitando request");
    return unauthorized("Service authentication not configured");
  }

  const authHeader = req.headers.get("Authorization") || "";
  const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!bearer) return unauthorized("Missing service credentials");

  const ok =
    (serviceKey ? timingSafeEqual(bearer, serviceKey) : false) ||
    (cronSecret ? timingSafeEqual(bearer, cronSecret) : false);

  if (!ok) return unauthorized("Invalid service credentials");
  return null;
}

/**
 * Autoriza uma ação sobre `targetUserId`: o próprio usuário autenticado
 * (via JWT) ou um membro do staff. Usado em endpoints sensíveis chamados
 * pelo app (ex.: enrollment facial, hooks de auth).
 *
 * @returns `{ userId, isStaff }` se autorizado, ou uma `Response` (401/403).
 */
export async function authorizeUserOrStaff(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  authHeader: string | null,
  targetUserId: string | undefined,
): Promise<{ userId: string; isStaff: boolean } | Response> {
  const { user, error } = await getAuthenticatedUser(authHeader);
  if (error || !user) return unauthorized("Unauthorized");

  if (targetUserId && user.id === targetUserId) {
    return { userId: user.id, isStaff: false };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile && (STAFF_ROLES as readonly string[]).includes(profile.role)) {
    return { userId: user.id, isStaff: true };
  }

  return forbidden("Forbidden");
}
