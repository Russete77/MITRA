// ============================================================================
// MITRA Admin — Supabase Client (server / RSC)
// ============================================================================
// Usado em Server Components e no guard de layout. getUser() valida o JWT.
// ============================================================================
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export async function createServerSupabase() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // Server Components não podem escrever cookies; no-op.
          // A renovação de sessão é feita pelo middleware.
        },
      },
    }
  );
}

export const STAFF_ROLES = ["receptionist", "manager", "owner", "admin"];

/**
 * Retorna o usuário staff autenticado ou null.
 * Valida JWT (getUser) + papel via tabela profiles.
 */
export async function getStaffUser() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (!profile || !STAFF_ROLES.includes(profile.role as string)) return null;
  return { id: user.id, email: user.email, ...profile };
}
