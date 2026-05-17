// ============================================================================
// MITRA - CORS Configuration (TD-002, TD-010)
// ============================================================================
// CORS headers configuráveis por tipo de função.
// Admin → só dashboard. Webhooks → sem CORS. App → whitelist.
// ============================================================================

export type CorsProfile = "admin" | "app" | "webhook" | "internal";

const ADMIN_ORIGINS = [
  "https://admin.mitraacademia.com.br",
  "https://dashboard.mitraacademia.com.br",
  // Desenvolvimento local
  "http://localhost:3000",
  "http://localhost:3001",
];

const APP_ORIGINS = [
  "https://app.mitraacademia.com.br",
  "https://mitraacademia.com.br",
  // Desenvolvimento local
  "http://localhost:8081",
  "http://localhost:19006",
  "http://localhost:19000",
];

function getAllowedOrigin(requestOrigin: string | null, profile: CorsProfile): string {
  if (profile === "webhook" || profile === "internal") return "";

  if (!requestOrigin) return "";

  const origins = profile === "admin" ? ADMIN_ORIGINS : APP_ORIGINS;
  return origins.includes(requestOrigin) ? requestOrigin : "";
}

export function getCorsHeaders(requestOrigin: string | null, profile: CorsProfile): Record<string, string> {
  if (profile === "webhook" || profile === "internal") {
    return {}; // Webhooks não precisam de CORS
  }

  const origin = getAllowedOrigin(requestOrigin, profile);
  if (!origin) return {};

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export function handleCorsOptions(req: Request, profile: CorsProfile): Response | null {
  if (req.method !== "OPTIONS") return null;
  const origin = req.headers.get("Origin");
  return new Response("ok", { headers: getCorsHeaders(origin, profile) });
}
