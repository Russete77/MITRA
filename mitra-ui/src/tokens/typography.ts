// ============================================================================
// MITRA Design System - Tipografia
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.2, Tabela 27
// Fonte: Inter (todas as variações)
// ============================================================================

export const fontFamily = {
  regular: "Inter-Regular",
  medium: "Inter-Medium",
  semiBold: "Inter-SemiBold",
  bold: "Inter-Bold",
} as const;

/**
 * Escala tipográfica conforme Tabela 27 do doc v4.
 * Cada entrada mapeia: fontSize, lineHeight, fontFamily, fontWeight.
 */
export const typography = {
  /** Título (H1): Inter Bold, 32px / 2rem */
  h1: {
    fontFamily: fontFamily.bold,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700" as const,
  },
  /** Subtítulo (H2): Inter SemiBold, 24px / 1.5rem */
  h2: {
    fontFamily: fontFamily.semiBold,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "600" as const,
  },
  /** Seção (H3): Inter Medium, 20px / 1.25rem */
  h3: {
    fontFamily: fontFamily.medium,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "500" as const,
  },
  /** Corpo: Inter Regular, 16px / 1rem */
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  /** Body Small: Inter Regular, 14px */
  bodySmall: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
  },
  /** Caption: Inter Regular, 14px / 0.875rem */
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
  },
  /** Botões: Inter SemiBold, 16px / 1rem */
  button: {
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600" as const,
  },
  /** Label pequeno: Inter Medium, 12px */
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
  },
  /** Número grande (stats/KPIs): Inter Bold, 40px */
  stat: {
    fontFamily: fontFamily.bold,
    fontSize: 40,
    lineHeight: 48,
    fontWeight: "700" as const,
  },
} as const;

export type TypographyToken = keyof typeof typography;
