// ============================================================================
// MITRA Design System - Tipografia
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.2, Tabela 27
// Fonte: Archivo (display), DM Sans (corpo), JetBrains Mono (labels)
// ============================================================================

export const fontFamily = {
  // DM Sans — corpo/UI
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semiBold: "DMSans_700Bold",
  bold: "DMSans_700Bold",
  // Archivo — display/headlines (peso 900)
  display: "Archivo_900Black",
  // JetBrains Mono — labels/eyebrows
  mono: "JetBrainsMono_500Medium",
} as const;

/**
 * Escala tipográfica conforme Tabela 27 do doc v4.
 * Cada entrada mapeia: fontSize, lineHeight, fontFamily, fontWeight.
 */
export const typography = {
  /** Título (H1): Archivo 900, 32px / 2rem */
  h1: {
    fontFamily: fontFamily.display,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700" as const,
    letterSpacing: -1.3,
  },
  /** Subtítulo (H2): Archivo 900, 24px / 1.5rem */
  h2: {
    fontFamily: fontFamily.display,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "600" as const,
    letterSpacing: -0.6,
  },
  /** Seção (H3): DM Sans SemiBold, 20px / 1.25rem */
  h3: {
    fontFamily: fontFamily.semiBold,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "500" as const,
  },
  /** Corpo: DM Sans Regular, 16px / 1rem */
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  /** Body Small: DM Sans Regular, 14px */
  bodySmall: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
  },
  /** Caption: DM Sans Regular, 14px / 0.875rem */
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
  },
  /** Botões: DM Sans SemiBold, 16px / 1rem */
  button: {
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600" as const,
  },
  /** Label pequeno: JetBrains Mono, 12px */
  label: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
    letterSpacing: 1.2,
  },
  /** Número grande (stats/KPIs): Archivo 900, 40px */
  stat: {
    fontFamily: fontFamily.display,
    fontSize: 40,
    lineHeight: 48,
    fontWeight: "700" as const,
    letterSpacing: -1.6,
  },
} as const;

export type TypographyToken = keyof typeof typography;
