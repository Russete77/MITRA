// ============================================================================
// MITRA App — Network Status Hook
// ============================================================================
// Detecta conectividade da rede e sincroniza queue quando online
// Suporta fallback se NetInfo não estiver disponível
// ============================================================================

import { useEffect, useState, useCallback } from "react";
import NetInfo from "@react-native-community/netinfo";
import { processOfflineQueue } from "@/lib/offline-queue";

export interface NetworkState {
  isOnline: boolean;
  isConnected: boolean;
  type: string | null;
}

/**
 * Hook que monitora o status da rede
 * Dispara processamento da queue quando volta online
 */
export function useNetworkStatus(): NetworkState {
  const [state, setState] = useState<NetworkState>({
    isOnline: true,
    isConnected: true,
    type: null,
  });

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const checkNetworkState = async () => {
      try {
        const netInfo = await NetInfo.fetch();

        const isOnline = netInfo.isConnected ?? true;
        const isInternetReachable = netInfo.isInternetReachable ?? true;

        setState({
          isOnline: isOnline && isInternetReachable,
          isConnected: isOnline,
          type: netInfo.type,
        });

        // Se voltou online, processa a fila
        if (isOnline && isInternetReachable) {
          await processOfflineQueue();
        }
      } catch (error) {
        console.warn("[useNetworkStatus] Erro ao verificar rede:", error);
        // Assume que está online por segurança
        setState((prev) => ({ ...prev, isOnline: true }));
      }
    };

    // Verifica estado inicial
    checkNetworkState();

    // Subscreve a mudanças
    try {
      unsubscribe = NetInfo.addEventListener((state) => {
        const isOnline = !!state.isConnected && (state.isInternetReachable ?? true);

        setState({
          isOnline,
          isConnected: state.isConnected ?? false,
          type: state.type,
        });

        // Processa queue ao voltar online
        if (isOnline) {
          processOfflineQueue().catch((error) =>
            console.error("[useNetworkStatus] Erro ao processar queue:", error)
          );
        }
      });
    } catch (error) {
      console.warn(
        "[useNetworkStatus] NetInfo não disponível, usando fallback",
        error
      );
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  return state;
}
