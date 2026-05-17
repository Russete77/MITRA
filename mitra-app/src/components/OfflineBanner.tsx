// ============================================================================
// MITRA App — Offline Banner Component
// ============================================================================
// Mostra notificação visual quando offline
// Pode ser incluído em layouts para mostrar estado de conectividade
// ============================================================================

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { colors } from "@mitra/ui";

/**
 * Banner que aparece quando o app está offline
 *
 * @example
 * ```tsx
 * <OfflineBanner />
 * ```
 */
export function OfflineBanner() {
  const { isOnline } = useNetworkStatus();

  if (isOnline) return null;

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>
        ⚠️ Modo offline — Dados em cache serão usados
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.warning || "#FFA500",
    paddingVertical: 8,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.border || "#E0E0E0",
  },
  text: {
    color: "#000",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
});

/**
 * Hook que retorna informações do offline para usar em componentes
 */
export function useOfflineIndicator() {
  const { isOnline } = useNetworkStatus();
  return {
    isOffline: !isOnline,
    showOfflineMessage: !isOnline,
  };
}
