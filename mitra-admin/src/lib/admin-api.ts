// ============================================================================
// MITRA Admin — API Client (chamadas à admin-api Edge Function)
// ============================================================================
import { createClient } from "./supabase";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface ApiOptions {
  method?: HttpMethod;
  body?: Record<string, unknown>;
  params?: Record<string, string>;
}

export async function adminApi<T = unknown>(
  path: string,
  options: ApiOptions = {}
): Promise<{ data: T | null; error: string | null }> {
  const { method = "GET", body, params } = options;

  try {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return { data: null, error: "Não autenticado" };
    }

    const queryString = params
      ? "?" + new URLSearchParams(params).toString()
      : "";

    // Normaliza barra inicial: o router do backend espera
    // /admin-api/{recurso}, e "//x" quebraria o parsing.
    const cleanPath = path.replace(/^\/+/, "");

    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-api/${cleanPath}${queryString}`;

    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      return {
        data: null,
        error: errorBody.error || `Erro ${res.status}`,
      };
    }

    const data = await res.json();
    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Erro desconhecido",
    };
  }
}

// ============================================================================
// Métodos de conveniência (estilo axios): retornam os dados diretamente
// e LANÇAM em caso de erro — usados em páginas que fazem try/catch.
// ============================================================================
async function request<T>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const { data, error } = await adminApi<T>(path, options);
  if (error) throw new Error(error);
  return data as T;
}

adminApi.get = <T = unknown>(path: string, params?: Record<string, string>) =>
  request<T>(path, { method: "GET", params });

adminApi.post = <T = unknown>(path: string, body?: Record<string, unknown>) =>
  request<T>(path, { method: "POST", body });

adminApi.put = <T = unknown>(path: string, body?: Record<string, unknown>) =>
  request<T>(path, { method: "PUT", body });

adminApi.patch = <T = unknown>(path: string, body?: Record<string, unknown>) =>
  request<T>(path, { method: "PATCH", body });

adminApi.delete = <T = unknown>(path: string) =>
  request<T>(path, { method: "DELETE" });
