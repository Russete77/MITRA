// ============================================================================
// MITRA - Response Helpers (TD-002, TD-005)
// ============================================================================
// Helper unificado para respostas JSON. Substitui json(), jsonResponse(),
// e construções inline de Response.
// ============================================================================

import { getCorsHeaders, CorsProfile } from "./cors.ts";

export interface ErrorResponse {
  error: string;
  code?: string;
  details?: unknown;
}

/**
 * Cria uma Response JSON padronizada com CORS correto.
 *
 * @param data - Corpo da resposta
 * @param status - HTTP status code (default 200)
 * @param opts.corsProfile - Perfil CORS a aplicar
 * @param opts.requestOrigin - Origin do request (para CORS)
 */
export function jsonResponse(
  data: Record<string, unknown> | ErrorResponse,
  status = 200,
  opts: { corsProfile?: CorsProfile; requestOrigin?: string | null } = {},
): Response {
  const cors = opts.corsProfile
    ? getCorsHeaders(opts.requestOrigin ?? null, opts.corsProfile)
    : {};

  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

/** Atalho para erro 400 */
export function badRequest(error: string, details?: unknown, opts?: { corsProfile?: CorsProfile; requestOrigin?: string | null }): Response {
  return jsonResponse({ error, code: "BAD_REQUEST", details }, 400, opts);
}

/** Atalho para erro 401 */
export function unauthorized(error = "Unauthorized", opts?: { corsProfile?: CorsProfile; requestOrigin?: string | null }): Response {
  return jsonResponse({ error, code: "UNAUTHORIZED" }, 401, opts);
}

/** Atalho para erro 403 */
export function forbidden(error = "Forbidden", opts?: { corsProfile?: CorsProfile; requestOrigin?: string | null }): Response {
  return jsonResponse({ error, code: "FORBIDDEN" }, 403, opts);
}

/** Atalho para erro 404 */
export function notFound(error = "Not found", opts?: { corsProfile?: CorsProfile; requestOrigin?: string | null }): Response {
  return jsonResponse({ error, code: "NOT_FOUND" }, 404, opts);
}

/** Atalho para erro 500 */
export function internalError(error = "Internal server error", opts?: { corsProfile?: CorsProfile; requestOrigin?: string | null }): Response {
  return jsonResponse({ error, code: "INTERNAL_ERROR" }, 500, opts);
}
