// ============================================================================
// MITRA App — TanStack Query Client Configuration with AsyncStorage Persistence
// ============================================================================
// Configura QueryClient com persistência em AsyncStorage para offline support
// Usa createAsyncStoragePersister para cache persistente de queries
// ============================================================================

import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient } from "@tanstack/react-query";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";

/**
 * Cria e configura o QueryClient com valores padrão otimizados
 * para aplicações mobile com suporte offline
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Dados em cache por 5 minutos antes de considerar stale
        staleTime: 1000 * 60 * 5,

        // Mantém dados em cache por 24 horas (garbage collection)
        gcTime: 1000 * 60 * 60 * 24,

        // Não refetch automaticamente ao voltar a janela ativa
        refetchOnWindowFocus: false,

        // Refetch ao reconectar a rede
        refetchOnReconnect: true,

        // Retry uma vez em caso de erro
        retry: 1,
      },
      mutations: {
        // Retry uma vez para mutações
        retry: 1,
      },
    },
  });
}

/**
 * Cria o persister de AsyncStorage para cache persistente
 */
export function createAsyncStorageQueryPersister() {
  // maxAge é configurado no PersistQueryClientProvider (persistOptions)
  return createAsyncStoragePersister({
    storage: AsyncStorage,
    throttleTime: 1000,
  });
}

// Instância global do QueryClient
let queryClient: QueryClient | null = null;

/**
 * Obtém ou cria a instância global do QueryClient
 */
export function getQueryClient(): QueryClient {
  if (!queryClient) {
    queryClient = createQueryClient();
  }
  return queryClient;
}

/**
 * Reseta o QueryClient (útil para logout)
 */
export function resetQueryClient() {
  if (queryClient) {
    queryClient.clear();
    queryClient = null;
  }
}
