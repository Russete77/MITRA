// ============================================================================
// MITRA - Supabase Client Factory (TD-002)
// ============================================================================
// Inicialização centralizada do Supabase client.
// Evita repetir env var reads e client creation em cada função.
// ============================================================================

import { createClient, SupabaseClient } from "@supabase/supabase-js";

/** Cria um Supabase client com a service role key (acesso total). */
export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key);
}

/** Cria um Supabase client autenticado com o JWT do usuário. */
export function createUserClient(authHeader: string): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
  return createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
}

/** Extrai e valida o usuário autenticado a partir do header Authorization. */
export async function getAuthenticatedUser(authHeader: string | null): Promise<{
  user: { id: string; email?: string } | null;
  error: string | null;
}> {
  if (!authHeader) return { user: null, error: "Missing Authorization header" };

  const userClient = createUserClient(authHeader);
  const { data: { user }, error } = await userClient.auth.getUser();

  if (error || !user) return { user: null, error: error?.message || "Invalid token" };
  return { user: { id: user.id, email: user.email }, error: null };
}

export { SupabaseClient };
