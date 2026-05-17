// ============================================================================
// MITRA Design System - Bordas
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.2
// Border Radius: 8px (padrão), 12px (cards), 24px (pill/buttons)
// ============================================================================

/**
 * Tokens de border radius conforme doc v4.
 */
export const borderRadius = {
  /** 0px — sem arredondamento */
  none: 0,
  /** 4px — inputs pequenos, badges */
  sm: 4,
  /** 8px — padrão (botões, inputs, containers) */
  md: 8,
  /** 12px — cards */
  lg: 12,
  /** 24px — pill buttons, tags */
  pill: 24,
  /** 9999px — círculo perfeito (avatares) */
  full: 9999,
} as const;

/**
 * Tokens de borda (largura e cor padrão).
 */
export const borderWidth = {
  none: 0,
  thin: 1,
  medium: 2,
} as const;

export type BorderRadiusToken = keyof typeof borderRadius;
export type BorderWidthToken = keyof typeof borderWidth;
