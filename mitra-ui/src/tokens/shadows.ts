// ============================================================================
// MITRA Design System - Sombras
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.2
// Leve: 0 2px 8px rgba(0,0,0,0.08)
// Médio: 0 4px 16px rgba(0,0,0,0.12)
// ============================================================================

/**
 * Sombras para React Native (shadowOffset, shadowOpacity, shadowRadius, elevation).
 * Cada entrada inclui também `boxShadow` para uso em react-native-web / Next.js.
 */
export const shadows = {
  /** Sombra leve — cards, inputs em repouso */
  light: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
    // Web fallback
    boxShadow: "0px 2px 8px rgba(0, 0, 0, 0.08)",
  },
  /** Sombra média — cards elevados, dropdowns, modais */
  medium: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 4,
    // Web fallback
    boxShadow: "0px 4px 16px rgba(0, 0, 0, 0.12)",
  },
  /** Sem sombra */
  none: {
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
    boxShadow: "none",
  },
} as const;

export type ShadowToken = keyof typeof shadows;
