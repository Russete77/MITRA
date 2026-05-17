// ============================================================================
// MITRA App — Offline Query & Mutation Hooks
// ============================================================================
// Wrappers torno de TanStack Query com suporte offline
// useOfflineQuery = versão de query com cache local
// useOfflineMutation = versão de mutation com offline queue
// ============================================================================

import { useState, useEffect } from "react";
import {
  useQuery as useTanStackQuery,
  useQueryClient,
  useIsFetching,
} from "@tanstack/react-query";
import { useMutation as useTanStackMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { getOfflineQueue } from "@/lib/offline-queue";
import { useNetworkStatus } from "./useNetworkStatus";

/**
 * Hook wrapper de useQuery com suporte offline
 *
 * @param queryKey Chave única para a query
 * @param fetcher Função async que retorna os dados
 * @param options Opções do TanStack Query
 *
 * @example
 * ```ts
 * const { data, isLoading, error } = useOfflineQuery(
 *   ['profile', userId],
 *   () => api('app-api', { params: { action: 'get-profile' } })
 * );
 * ```
 */
type ApiEnvelope<T> = { data: T | null; error: string | null };

export function useOfflineQuery<T>(
  queryKey: unknown[],
  fetcher: () => Promise<ApiEnvelope<T>>,
  options: Record<string, unknown> = {}
) {
  const { isOnline } = useNetworkStatus();
  const isFetching = useIsFetching();

  const query = useTanStackQuery<ApiEnvelope<T>>({
    queryKey,
    queryFn: fetcher,
    // Use dados em cache se offline
    staleTime: isOnline ? 1000 * 60 * 5 : Infinity,
    gcTime: 1000 * 60 * 60 * 24,
    retry: isOnline ? 1 : false,
    ...options,
  });

  // Mapeia status de fetching
  const isLoading = query.isPending && !query.data;

  return {
    data: query.data?.data ?? null,
    isLoading,
    error: query.data?.error ?? query.error?.message ?? null,
    refetch: query.refetch,
    isOffline: !isOnline && query.isStale,
    isFetching: isFetching > 0,
  };
}

/**
 * Hook wrapper de useMutation com suporte offline
 *
 * @param mutationFn Função que faz a mutação
 * @param options Opções do TanStack Query
 *
 * @example
 * ```ts
 * const { mutate, isLoading } = useOfflineMutation(
 *   async (data) => api('app-api', { method: 'POST', body: data })
 * );
 *
 * const handleSubmit = () => {
 *   mutate({ action: 'update-profile', full_name: 'João' });
 * };
 * ```
 */
/** Forma padrão das variáveis de mutação (compatível com a offline queue). */
export interface ApiMutationVars {
  /** Path do app-api, ex.: "workouts/sessions" */
  functionName: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: Record<string, unknown>;
  params?: Record<string, string | number | boolean | undefined>;
}

interface OfflineMutationOptions<TData, TVariables> {
  onError?: (error: Error, variables: TVariables) => void;
  onSuccess?: (data: ApiEnvelope<TData>, variables: TVariables) => void;
  invalidateQueries?: unknown[];
}

export function useOfflineMutation<
  TData,
  TVariables extends ApiMutationVars = ApiMutationVars,
>(
  mutationFn: (variables: TVariables) => Promise<ApiEnvelope<TData>>,
  options: OfflineMutationOptions<TData, TVariables> = {}
) {
  const { isOnline } = useNetworkStatus();
  const queryClient = useQueryClient();
  const queue = getOfflineQueue();

  const mutation = useTanStackMutation<ApiEnvelope<TData>, Error, TVariables>({
    mutationFn,
    onError: async (error, variables) => {
      // Se offline, adiciona à fila para replay posterior
      if (!isOnline && variables && typeof variables === "object") {
        await queue.enqueue(variables.functionName, {
          method: variables.method,
          body: variables.body,
          params: variables.params,
        });
      }
      options.onError?.(error, variables);
    },
    onSuccess: (data, variables) => {
      if (options.invalidateQueries) {
        queryClient.invalidateQueries({ queryKey: options.invalidateQueries });
      }
      options.onSuccess?.(data, variables);
    },
  });

  return {
    mutate: mutation.mutate,
    mutateAsync: mutation.mutateAsync,
    isLoading: mutation.isPending,
    error: mutation.error?.message ?? null,
    isOffline: !isOnline,
  };
}

/**
 * Hook que monitora o comprimento da offline queue
 * Útil para mostrar badge de mutações pendentes
 */
export function useOfflineQueueLength() {
  const [length, setLength] = useState(0);

  useEffect(() => {
    const queue = getOfflineQueue();

    // Define comprimento inicial
    setLength(queue.getLength());

    // Subscreve a mudanças
    const unsubscribe = queue.subscribe((q) => {
      setLength(q.length);
    });

    return unsubscribe;
  }, []);

  return length;
}

// Re-export para compatibilidade
export { useNetworkStatus };
