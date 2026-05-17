// ============================================================================
// MITRA Admin — Auth Middleware
// ============================================================================
// Redireciona para /login se não há sessão ativa.
// Redireciona para /dashboard se já está logado e tenta acessar /login.
// ============================================================================
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options?: CookieOptions }[]
        ) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response = NextResponse.next({
              request: { headers: request.headers },
            });
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // getUser() valida o JWT contra o servidor de auth (getSession() apenas
  // lê o cookie, sem verificar assinatura — inseguro server-side).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLoginPage = request.nextUrl.pathname === "/login";

  // Não autenticado tentando acessar página protegida
  if (!user && !isLoginPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (user) {
    // Verifica o papel (staff) — defesa em profundidade além do backend
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const STAFF_ROLES = ["receptionist", "manager", "owner", "admin"];
    const isStaff = !!profile && STAFF_ROLES.includes(profile.role as string);

    if (!isStaff && !isLoginPage) {
      // Autenticado mas sem permissão: encerra sessão e manda para login
      await supabase.auth.signOut();
      return NextResponse.redirect(new URL("/login?error=unauthorized", request.url));
    }

    // Staff já logado tentando acessar login
    if (isStaff && isLoginPage) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Proteger todas as rotas exceto assets estáticos e API
    "/((?!_next/static|_next/image|favicon.ico|api).*)",
  ],
};
