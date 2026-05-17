// ============================================================================
// MITRA - Sentry Error Tracking (TD-021)
// ============================================================================
// Integração leve com Sentry via HTTP API (sem SDK pesado).
// Captura exceções e envia para o Sentry DSN configurado.
// Funciona em Deno Edge Functions sem dependências externas.
// ============================================================================

interface SentryEvent {
  exception?: {
    values: Array<{
      type: string;
      value: string;
      stacktrace?: { frames: Array<{ filename: string; lineno?: number; function?: string }> };
    }>;
  };
  message?: string;
  level: "fatal" | "error" | "warning" | "info";
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
  environment?: string;
  server_name?: string;
  timestamp?: number;
  platform: string;
}

/** Parse Sentry DSN into its components. */
function parseDsn(dsn: string): { publicKey: string; host: string; projectId: string } | null {
  try {
    const url = new URL(dsn);
    const publicKey = url.username;
    const host = url.hostname;
    const projectId = url.pathname.replace("/", "");
    if (!publicKey || !host || !projectId) return null;
    return { publicKey, host, projectId };
  } catch {
    return null;
  }
}

/**
 * Captura uma exceção e envia para o Sentry.
 * Non-blocking — nunca interrompe o fluxo principal.
 */
export async function captureException(
  error: Error | unknown,
  context?: {
    tags?: Record<string, string>;
    extra?: Record<string, unknown>;
    functionName?: string;
  }
): Promise<void> {
  const dsn = Deno.env.get("SENTRY_DSN");
  if (!dsn) return;

  const parsed = parseDsn(dsn);
  if (!parsed) {
    console.error("[Sentry] DSN inválido");
    return;
  }

  const err = error instanceof Error ? error : new Error(String(error));
  const environment = Deno.env.get("ENVIRONMENT") || "production";

  const event: SentryEvent = {
    exception: {
      values: [
        {
          type: err.name || "Error",
          value: err.message,
          stacktrace: err.stack
            ? {
                frames: err.stack
                  .split("\n")
                  .slice(1, 10)
                  .map((line) => {
                    const match = line.match(/at\s+(.+?)\s+\((.+?):(\d+)/);
                    return {
                      function: match?.[1] || "anonymous",
                      filename: match?.[2] || line.trim(),
                      lineno: match?.[3] ? parseInt(match[3]) : undefined,
                    };
                  }),
              }
            : undefined,
        },
      ],
    },
    level: "error",
    tags: {
      runtime: "deno",
      ...(context?.functionName ? { function: context.functionName } : {}),
      ...context?.tags,
    },
    extra: context?.extra,
    environment,
    server_name: "mitra-edge-functions",
    timestamp: Date.now() / 1000,
    platform: "node", // Sentry espera "node" para server-side JS
  };

  const url = `https://${parsed.host}/api/${parsed.projectId}/store/`;

  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=mitra-deno/1.0`,
      },
      body: JSON.stringify(event),
    });
  } catch (_) {
    // Non-blocking — não logar para evitar loop
  }
}

/**
 * Captura uma mensagem (não exceção) no Sentry.
 */
export async function captureMessage(
  message: string,
  level: "info" | "warning" | "error" = "info",
  context?: {
    tags?: Record<string, string>;
    extra?: Record<string, unknown>;
    functionName?: string;
  }
): Promise<void> {
  const dsn = Deno.env.get("SENTRY_DSN");
  if (!dsn) return;

  const parsed = parseDsn(dsn);
  if (!parsed) return;

  const environment = Deno.env.get("ENVIRONMENT") || "production";

  const event: SentryEvent = {
    message,
    level,
    tags: {
      runtime: "deno",
      ...(context?.functionName ? { function: context.functionName } : {}),
      ...context?.tags,
    },
    extra: context?.extra,
    environment,
    server_name: "mitra-edge-functions",
    timestamp: Date.now() / 1000,
    platform: "node",
  };

  const url = `https://${parsed.host}/api/${parsed.projectId}/store/`;

  try {
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=mitra-deno/1.0`,
      },
      body: JSON.stringify(event),
    });
  } catch (_) {
    // Non-blocking
  }
}

/**
 * Wrapper para servir uma Edge Function com captura automática de erros.
 * Uso: serve(withSentry("function-name", handler))
 */
export function withSentry(
  functionName: string,
  handler: (req: Request) => Promise<Response>
): (req: Request) => Promise<Response> {
  return async (req: Request) => {
    try {
      return await handler(req);
    } catch (error) {
      await captureException(error, {
        functionName,
        extra: {
          method: req.method,
          url: req.url,
        },
      });
      throw error; // Re-throw para manter o comportamento original
    }
  };
}
