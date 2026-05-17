// ============================================================================
// MITRA Design System - Espaçamento
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.2
// Base: 4px | Escala: 8, 12, 16, 24, 32, 48, 64px
// ============================================================================

/** Base unit em pixels */
export const SPACING_BASE = 4;

/**
 * Escala de espaçamento conforme doc v4.
 * Valores em pixels, usar diretamente em padding/margin/gap.
 */
export const spacing = {
  /** 4px — micro gap */
  xs: 4,
  /** 8px — tight spacing */
  sm: 8,
  /** 12px — compact spacing */
  md: 12,
  /** 16px — default spacing */
  lg: 16,
  /** 24px — comfortable spacing */
  xl: 24,
  /** 32px — section spacing */
  "2xl": 32,
  /** 48px — large section spacing */
  "3xl": 48,
  /** 64px — page-level spacing */
  "4xl": 64,
  /** Alias de "2xl" (32px) — compatibilidade com telas */
  xxl: 32,
  /** Alias de "3xl" (48px) — compatibilidade com telas */
  xxxl: 48,
} as const;

export type SpacingToken = keyof typeof spacing;
