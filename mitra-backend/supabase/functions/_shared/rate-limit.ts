// ============================================================================
// MITRA - Rate Limiting (TD-011)
// ============================================================================
// Rate limiter in-memory para Edge Functions.
// Limitação: reset a cada cold start (estado não persiste entre invocações).
//
// Para produção com alto volume, considerar:
// - Cloudflare Rate Limiting (proxy reverso)
// - Redis/Upstash (persistente entre invocações)
// - Supabase pg rate limiting via tabela + função
//
// Este módulo serve como proteção básica contra abuse within a single
// function invocation lifetime.
// ============================================================================

export interface RateLimitConfig {
  /** Número máximo de requests no intervalo. */
  maxRequests: number;
  /** Janela de tempo em segundos. */
  windowSeconds: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

/**
 * Verifica se um identificador (IP, user_id, API key) excedeu o rate limit.
 *
 * @param identifier - Chave única (ex: IP address, user_id)
 * @param config - Configuração do rate limit
 * @returns { allowed: boolean, remaining: number, resetAt: number }
 *
 * @example
 * ```ts
 * const clientIp = req.headers.get("x-forwarded-for") || "unknown";
 * const result = checkRateLimit(clientIp, { maxRequests: 60, windowSeconds: 60 });
 * if (!result.allowed) {
 *   return new Response("Too Many Requests", {
 *     status: 429,
 *     headers: {
 *       "Retry-After": String(Math.ceil((result.resetAt - Date.now()) / 1000)),
 *       "X-RateLimit-Limit": String(config.maxRequests),
 *       "X-RateLimit-Remaining": "0",
 *     },
 *   });
 * }
 * ```
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = store.get(identifier);

  // Limpar entrada expirada
  if (entry && now >= entry.resetAt) {
    store.delete(identifier);
  }

  const current = store.get(identifier);

  if (!current) {
    // Primeira request na janela
    store.set(identifier, {
      count: 1,
      resetAt: now + config.windowSeconds * 1000,
    });
    return { allowed: true, remaining: config.maxRequests - 1, resetAt: now + config.windowSeconds * 1000 };
  }

  if (current.count >= config.maxRequests) {
    return { allowed: false, remaining: 0, resetAt: current.resetAt };
  }

  current.count++;
  return { allowed: true, remaining: config.maxRequests - current.count, resetAt: current.resetAt };
}

/**
 * Middleware de rate limiting para Edge Functions.
 * Retorna null se permitido, ou uma Response 429 se bloqueado.
 *
 * @example
 * ```ts
 * const rateLimitResponse = rateLimitMiddleware(req, {
 *   maxRequests: 30,
 *   windowSeconds: 60,
 * });
 * if (rateLimitResponse) return rateLimitResponse;
 * // ... continuar processamento normal
 * ```
 */
export function rateLimitMiddleware(
  req: Request,
  config: RateLimitConfig
): Response | null {
  const identifier =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const result = checkRateLimit(identifier, config);

  if (!result.allowed) {
    const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000);
    return new Response(
      JSON.stringify({
        error: "Too Many Requests",
        retry_after_seconds: retryAfter,
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(retryAfter),
          "X-RateLimit-Limit": String(config.maxRequests),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
        },
      }
    );
  }

  return null;
}

/** Configurações recomendadas por tipo de endpoint. */
export const RATE_LIMITS = {
  /** API pública (login, signup): 10 req/min por IP */
  auth: { maxRequests: 10, windowSeconds: 60 } as RateLimitConfig,
  /** API do app (requests autenticadas): 60 req/min por IP */
  app: { maxRequests: 60, windowSeconds: 60 } as RateLimitConfig,
  /** API admin (dashboard): 120 req/min por IP */
  admin: { maxRequests: 120, windowSeconds: 60 } as RateLimitConfig,
  /** Webhooks (Asaas, Control iD): 30 req/min por IP */
  webhook: { maxRequests: 30, windowSeconds: 60 } as RateLimitConfig,
} as const;

/**
 * Limpa entradas expiradas do store (housekeeping).
 * Chamado automaticamente em intervalos ou manualmente.
 */
export function cleanupExpiredEntries(): number {
  const now = Date.now();
  let cleaned = 0;
  for (const [key, entry] of store.entries()) {
    if (now >= entry.resetAt) {
      store.delete(key);
      cleaned++;
    }
  }
  return cleaned;
}
