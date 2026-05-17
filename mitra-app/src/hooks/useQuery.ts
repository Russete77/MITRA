// ============================================================================
// MITRA App — Generic Data Fetching Hook
// ============================================================================
// Eliminates boilerplate useState/try-catch/finally pattern across all hooks.
// Every data-fetching hook should use this instead of duplicating loading logic.
// ============================================================================

import { useEffect, useState, useCallback, useRef } from "react";

export interface UseQueryResult<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

interface UseQueryOptions {
  /** Skip automatic fetch on mount (useful when dependency is null) */
  enabled?: boolean;
}

/**
 * Generic data-fetching hook that manages loading, error, and data states.
 *
 * @param fetcher - Async function that returns the data
 * @param deps - Dependency array (refetches when deps change)
 * @param options - Configuration options
 *
 * @example
 * ```ts
 * const { data: profile, isLoading, error, refetch } = useQuery(
 *   () => supabase.from("profiles").select("*").eq("id", user.id).single().then(r => r.data),
 *   [user?.id],
 *   { enabled: !!user }
 * );
 * ```
 */
export function useQuery<T>(
  fetcher: () => Promise<T | null>,
  deps: unknown[] = [],
  options: UseQueryOptions = {}
): UseQueryResult<T> {
  const { enabled = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const execute = useCallback(async () => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const result = await fetcher();
      if (mountedRef.current) {
        setData(result);
      }
    } catch (e) {
      if (mountedRef.current) {
        setError(e instanceof Error ? e.message : "Erro desconhecido");
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [enabled, ...deps]);

  useEffect(() => {
    mountedRef.current = true;
    execute();
    return () => {
      mountedRef.current = false;
    };
  }, [execute]);

  return { data, isLoading, error, refetch: execute };
}
