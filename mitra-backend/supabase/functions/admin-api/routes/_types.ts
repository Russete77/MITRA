// ============================================================================
// MITRA - Admin API Route Context Types
// ============================================================================
// Type definitions for route handlers and shared context.
// ============================================================================

import { SupabaseClient } from "../../_shared/mod.ts";

export interface RouteContext {
  supabase: SupabaseClient;
  userId: string;
  profile: {
    role: string;
    organization_id: string;
  };
  url: URL;
  method: string;
  req: Request;
  action: string;
  subAction?: string;
  corsOpts: {
    corsProfile: "admin";
    requestOrigin: string | null;
  };
}
