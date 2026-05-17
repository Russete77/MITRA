// ============================================================================
// MITRA - Route Context Types
// ============================================================================
// Shared interface for all route handlers in the App API.
// ============================================================================

import { SupabaseClient } from "../../_shared/mod.ts";

export interface RouteContext {
  supabase: SupabaseClient;
  userId: string;
  url: URL;
  method: string;
  req: Request;
  action: string;
  corsOpts: {
    corsProfile: "app";
    requestOrigin: string | null;
  };
}
