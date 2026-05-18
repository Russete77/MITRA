// ============================================================================
// MITRA - Admin API (Refactored)
// ============================================================================
// Router dispatcher for admin endpoints.
// Auth: Bearer JWT + role check (receptionist, manager, owner, admin)
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  getAuthenticatedUser,
  jsonResponse,
  unauthorized,
  forbidden,
  notFound,
  internalError,
  captureException,
  STAFF_ROLES,
  handleHealthCheck,
  rateLimitMiddleware,
  RATE_LIMITS,
} from "../_shared/mod.ts";

import { handleDashboard } from "./routes/dashboard.ts";
import { handleMembers } from "./routes/members.ts";
import { handleFinancial } from "./routes/financial.ts";
import { handleAnalytics } from "./routes/analytics.ts";
import { handleDevices } from "./routes/devices.ts";
import { handleWorkouts } from "./routes/workouts.ts";
import { handleTrainingPlans } from "./routes/training-plans.ts";
import { handleStudents } from "./routes/students.ts";
import { handleInstructor } from "./routes/instructor.ts";
import { handleReports } from "./routes/reports.ts";
import { handleChurn } from "./routes/churn.ts";
import { handleMessages } from "./routes/messages.ts";

import type { RouteContext } from "./routes/_types.ts";

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return handleCorsOptions(req, "admin");
  }

  // Health check (no auth required)
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  // Rate limiting
  const rateLimitResponse = rateLimitMiddleware(req, RATE_LIMITS.admin);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const supabase = createServiceClient();
    const url = new URL(req.url);
    const authHeader = req.headers.get("Authorization");

    // Authenticate user
    const { user, error: authError } = await getAuthenticatedUser(authHeader);
    if (authError || !user) {
      return unauthorized("Unauthorized", {
        corsProfile: "admin",
        requestOrigin: req.headers.get("Origin"),
      });
    }

    // Get user profile and verify staff role
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, organization_id")
      .eq("id", user.id)
      .single();

    const earlyParts = url.pathname.replace("/admin-api/", "").split("/");
    const earlyResource = earlyParts[0];
    const roleAllowed =
      profile &&
      (STAFF_ROLES.includes(profile.role) ||
        (profile.role === "instructor" && earlyResource === "messages"));
    if (!roleAllowed) {
      return forbidden("Insufficient permissions", {
        corsProfile: "admin",
        requestOrigin: req.headers.get("Origin"),
      });
    }

    // Parse route
    const parts = url.pathname.replace("/admin-api/", "").split("/");
    const resource = parts[0];
    const action = parts[1] || "index";
    const subAction = parts[2];

    // Build context
    const ctx: RouteContext = {
      supabase,
      userId: user.id,
      profile,
      url,
      method: req.method,
      req,
      action,
      subAction,
      corsOpts: {
        corsProfile: "admin",
        requestOrigin: req.headers.get("Origin"),
      },
    };

    // Dispatch to handler
    if (resource === "dashboard") return handleDashboard(ctx);
    if (resource === "members") return handleMembers(ctx);
    if (resource === "financial") return handleFinancial(ctx);
    if (resource === "analytics") return handleAnalytics(ctx);
    if (resource === "devices") return handleDevices(ctx);
    if (resource === "workouts") return handleWorkouts(ctx);
    if (resource === "training-plans") return handleTrainingPlans(ctx);
    if (resource === "students") return handleStudents(ctx);
    if (resource === "instructor") return handleInstructor(ctx);
    if (resource === "reports") return handleReports(ctx);
    if (resource === "churn") return handleChurn(ctx);
    if (resource === "messages") return handleMessages(ctx);

    return notFound("Resource not found", {
      corsProfile: "admin",
      requestOrigin: req.headers.get("Origin"),
    });
  } catch (error) {
    console.error("[Admin API] Error:", error);
    await captureException(error, { functionName: "admin-api" });
    return internalError("Internal server error", {
      corsProfile: "admin",
      requestOrigin: null,
    });
  }
});
