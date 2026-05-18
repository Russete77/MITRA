// ============================================================================
// MITRA - App API (Mobile + Web)
// ============================================================================
// Thin router that dispatches to modular route handlers.
// Rota: /app-api/{resource}/{action}
// Auth: Bearer token JWT do Supabase Auth
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  getAuthenticatedUser,
  jsonResponse,
  unauthorized,
  notFound,
  internalError,
  captureException,
  getCorsHeaders,
  handleHealthCheck,
  rateLimitMiddleware,
  RATE_LIMITS,
} from "../_shared/mod.ts";

// Import route handlers
import { handleProfile } from "./routes/profile.ts";
import { handleSubscriptions } from "./routes/subscriptions.ts";
import { handleCheckins } from "./routes/checkins.ts";
import { handleGyms } from "./routes/gyms.ts";
import { handleWorkouts } from "./routes/workouts.ts";
import { handleClasses } from "./routes/classes.ts";
import { handlePayments } from "./routes/payments.ts";
import { handleNotifications } from "./routes/notifications.ts";
import { handleAssessments } from "./routes/assessments.ts";
import { handleAiCoach } from "./routes/ai-coach.ts";
import { handleMessages } from "./routes/messages.ts";

import { RouteContext } from "./routes/_types.ts";

serve(async (req: Request) => {
  const origin = req.headers.get("Origin");

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(origin, "app") });
  }

  // Health check (no auth required)
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  // Rate limiting
  const rateLimitResponse = rateLimitMiddleware(req, RATE_LIMITS.app);
  if (rateLimitResponse) return rateLimitResponse;

  const corsHeaders = getCorsHeaders(origin, "app");

  try {
    // Auth: extract user from JWT (validated against the auth server)
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return unauthorized("Unauthorized");

    const { user, error: authError } = await getAuthenticatedUser(authHeader);
    if (authError || !user) return unauthorized("Unauthorized");

    const supabase = createServiceClient();
    const userId = user.id;
    const url = new URL(req.url);
    const parts = url.pathname.replace("/app-api/", "").split("/");
    const resource = parts[0];
    const action = parts[1] || "index";
    const method = req.method;

    // Create route context
    const ctx: RouteContext = {
      supabase,
      userId,
      url,
      method,
      req,
      action,
      corsOpts: {
        corsProfile: "app",
        requestOrigin: req.headers.get("origin"),
      },
    };

    // Dispatch to route handlers
    let response: Response;

    if (resource === "profile") response = await handleProfile(ctx);
    else if (resource === "subscriptions") response = await handleSubscriptions(ctx);
    else if (resource === "checkins") response = await handleCheckins(ctx);
    else if (resource === "gyms") response = await handleGyms(ctx);
    else if (resource === "workouts") response = await handleWorkouts(ctx);
    else if (resource === "classes") response = await handleClasses(ctx);
    else if (resource === "payments") response = await handlePayments(ctx);
    else if (resource === "notifications") response = await handleNotifications(ctx);
    else if (resource === "assessments") response = await handleAssessments(ctx);
    else if (resource === "ai-coach") response = await handleAiCoach(ctx);
    else if (resource === "messages") response = await handleMessages(ctx);
    else response = notFound("Not found");

    // Add CORS headers to response
    const headers = new Headers(response.headers);
    Object.entries(corsHeaders).forEach(([key, value]) => {
      headers.set(key, value);
    });

    return new Response(response.body, {
      status: response.status,
      headers,
    });
  } catch (error) {
    console.error("[App API] Erro:", error);
    await captureException(error, { functionName: "app-api" });
    return internalError("Internal server error");
  }
});
