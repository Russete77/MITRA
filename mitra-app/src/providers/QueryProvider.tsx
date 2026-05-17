// ============================================================================
// MITRA App — Query Provider
// ============================================================================
// Provider que envolve toda a app com TanStack Query + AsyncStorage persistence
// Inclui offline queue processing e devtools (dev only)
// ============================================================================

import React, { useEffect, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import {
  createQueryClient,
  createAsyncStorageQueryPersister,
  getQueryClient,
} from "@/lib/query-client";
import { initializeOfflineQueue } from "@/lib/offline-queue";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";

/**
 * Inner component que usa o hook de rede
 * (precisa estar dentro de QueryClientProvider para hooks funcionarem)
 */
function QueryProviderInner({ children }: { children: React.ReactNode }) {
  useNetworkStatus();
  return <>{children}</>;
}

/**
 * Provider wrapper para TanStack Query com persistência
 *
 * @example
 * ```tsx
 * export default function App() {
 *   return (
 *     <QueryProvider>
 *       <RootNavigator />
 *     </QueryProvider>
 *   );
 * }
 * ```
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [isInitialized, setIsInitialized] = useState(false);
  const queryClient = getQueryClient();
  const persister = createAsyncStorageQueryPersister();

  useEffect(() => {
    // Inicializa a offline queue
    initializeOfflineQueue()
      .then(() => setIsInitialized(true))
      .catch((error) => {
        console.error("[QueryProvider] Erro ao inicializar offline queue:", error);
        setIsInitialized(true); // Continua mesmo se falhar
      });
  }, []);

  // Evita renderizar até estar inicializado
  if (!isInitialized) {
    return null;
  }

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: persister,
        maxAge: 1000 * 60 * 60 * 24, // 24 horas
      }}
    >
      <QueryProviderInner>{children}</QueryProviderInner>
    </PersistQueryClientProvider>
  );
}
