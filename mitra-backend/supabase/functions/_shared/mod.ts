// ============================================================================
// MITRA - Shared Module Index
// ============================================================================
// Ponto de entrada único: import { ... } from "../_shared/mod.ts"
// ============================================================================

export { getCorsHeaders, handleCorsOptions } from "./cors.ts";
export type { CorsProfile } from "./cors.ts";

export { createServiceClient, createUserClient, getAuthenticatedUser } from "./supabase.ts";
export type { SupabaseClient } from "./supabase.ts";

export {
  jsonResponse,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  internalError,
} from "./response.ts";

export { validate, schemas } from "./validation.ts";
export type { ValidationSchema, ValidationResult } from "./validation.ts";

export { validateAsaasWebhook, validateControlidWebhook } from "./webhook-auth.ts";

export { requireServiceAuth, authorizeUserOrStaff } from "./service-auth.ts";

export { recordEvent } from "./events.ts";
export type { EventCategory, RecordEventParams } from "./events.ts";

export { ControlIdClient } from "./controlid-client.ts";

export * from "./constants.ts";

export { captureException, captureMessage, withSentry } from "./sentry.ts";

export { fetchWithRetry, withRetry } from "./retry.ts";
export type { RetryOptions } from "./retry.ts";

export { checkRateLimit, rateLimitMiddleware, cleanupExpiredEntries, RATE_LIMITS } from "./rate-limit.ts";
export type { RateLimitConfig } from "./rate-limit.ts";

export { handleHealthCheck } from "./health.ts";
