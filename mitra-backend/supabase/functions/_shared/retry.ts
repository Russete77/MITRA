// ============================================================================
// MITRA - Retry Mechanism for External APIs (TD-012)
// ============================================================================
// Retry com exponential backoff para chamadas a APIs externas (Asaas,
// OneSignal, Resend, PostHog, Control iD).
// Evita falhas silenciosas por timeout ou erros transientes.
// ============================================================================

export interface RetryOptions {
  /** Número máximo de tentativas (incluindo a primeira). Default: 3 */
  maxAttempts?: number;
  /** Delay inicial em ms entre tentativas. Default: 1000 */
  initialDelayMs?: number;
  /** Fator de multiplicação do delay. Default: 2 (exponential backoff) */
  backoffFactor?: number;
  /** Delay máximo em ms. Default: 10000 */
  maxDelayMs?: number;
  /** HTTP status codes que devem ser retentados. Default: [408, 429, 500, 502, 503, 504] */
  retryableStatuses?: number[];
  /** Callback para logging de retry (opcional) */
  onRetry?: (attempt: number, error: Error | Response, delayMs: number) => void;
}

const DEFAULT_RETRYABLE_STATUSES = [408, 429, 500, 502, 503, 504];

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  backoffFactor: 2,
  maxDelayMs: 10000,
  retryableStatuses: DEFAULT_RETRYABLE_STATUSES,
  onRetry: () => {},
};

/**
 * Executa um fetch com retry automático e exponential backoff.
 *
 * @example
 * ```ts
 * const response = await fetchWithRetry("https://api.asaas.com/v3/payments", {
 *   method: "POST",
 *   headers: { "Content-Type": "application/json", access_token: apiKey },
 *   body: JSON.stringify(payload),
 * }, {
 *   maxAttempts: 3,
 *   onRetry: (attempt, err, delay) => console.log(`Retry ${attempt} em ${delay}ms`)
 * });
 * ```
 */
export async function fetchWithRetry(
  url: string,
  init?: RequestInit,
  options?: RetryOptions
): Promise<Response> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error | null = null;
  let delay = opts.initialDelayMs;

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      const response = await fetch(url, init);

      // Se o status é retentável e ainda temos tentativas
      if (opts.retryableStatuses.includes(response.status) && attempt < opts.maxAttempts) {
        // Respeitar Retry-After header se presente
        const retryAfter = response.headers.get("Retry-After");
        const retryDelay = retryAfter
          ? Math.min(parseInt(retryAfter) * 1000 || delay, opts.maxDelayMs)
          : delay;

        opts.onRetry(attempt, response, retryDelay);
        await sleep(retryDelay);
        delay = Math.min(delay * opts.backoffFactor, opts.maxDelayMs);
        continue;
      }

      return response;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < opts.maxAttempts) {
        opts.onRetry(attempt, lastError, delay);
        await sleep(delay);
        delay = Math.min(delay * opts.backoffFactor, opts.maxDelayMs);
      }
    }
  }

  throw lastError || new Error(`fetchWithRetry failed after ${opts.maxAttempts} attempts`);
}

/**
 * Executa uma função genérica com retry e exponential backoff.
 * Útil para operações que não são fetch (ex: Supabase SDK calls).
 *
 * @example
 * ```ts
 * const result = await withRetry(
 *   () => supabase.from("profiles").select("*").eq("id", userId).single(),
 *   { maxAttempts: 2 }
 * );
 * ```
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error | null = null;
  let delay = opts.initialDelayMs;

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < opts.maxAttempts) {
        opts.onRetry(attempt, lastError, delay);
        await sleep(delay);
        delay = Math.min(delay * opts.backoffFactor, opts.maxDelayMs);
      }
    }
  }

  throw lastError || new Error(`withRetry failed after ${opts.maxAttempts} attempts`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
