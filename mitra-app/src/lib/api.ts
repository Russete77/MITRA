// ============================================================================
// MITRA App — API Client (Edge Functions)
// ============================================================================
// O backend app-api roteia por PATH: /app-api/{recurso}/{ação}
// e responde com objetos "embrulhados" (ex.: { profile }, { checkins, total }).
//
// invoke("app-api/profile/me") → {SUPABASE_URL}/functions/v1/app-api/profile/me
// (o Supabase remove o prefixo /functions/v1; dentro da função o pathname é
//  /app-api/profile/me, que o router espera).
// ============================================================================
import { supabase } from "./supabase";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiOptions {
  method?: HttpMethod;
  body?: Record<string, unknown>;
  /** Query string params (?k=v) */
  params?: Record<string, string | number | boolean | undefined>;
}

export interface ApiResult<T> {
  data: T | null;
  error: string | null;
}

/**
 * Chama o app-api por path, com auth automática.
 *
 * @param path Recurso/ação SEM a barra inicial, ex.: "profile/me",
 *             "checkins/history", "workouts/sessions".
 *
 * @example
 * const { data } = await api<{ profile: Profile }>("profile/me");
 * const { data } = await api("workouts/sessions", { method: "POST", body: {...} });
 */
export async function api<T = unknown>(
  path: string,
  options: ApiOptions = {},
): Promise<ApiResult<T>> {
  const { method = "GET", body, params } = options;

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    let queryString = "";
    if (params) {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined) sp.append(k, String(v));
      }
      const s = sp.toString();
      if (s) queryString = `?${s}`;
    }

    const cleanPath = path.replace(/^\/+/, "");

    const { data, error } = await supabase.functions.invoke<T>(
      `app-api/${cleanPath}${queryString}`,
      {
        method,
        // supabase-js serializa objetos e seta o Content-Type corretamente
        body,
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
      },
    );

    if (error) {
      return { data: null, error: error.message };
    }

    return { data, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    return { data: null, error: message };
  }
}

/**
 * Variante que "desembrulha" uma chave da resposta.
 *
 * @example
 * const { data } = await apiUnwrap<Profile>("profile/me", "profile");
 */
export async function apiUnwrap<T = unknown>(
  path: string,
  key: string,
  options: ApiOptions = {},
): Promise<ApiResult<T>> {
  const res = await api<Record<string, unknown>>(path, options);
  if (res.error || !res.data) return { data: null, error: res.error };
  return { data: (res.data[key] as T) ?? null, error: null };
}
