// ============================================================================
// MITRA Design System - Paleta de Cores
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.1, Tabela 26
// ============================================================================

export const colors = {
  // ── Cores Principais (Tabela 26) ──────────────────────────
  /** #F5A623 — CTAs, Destaques, Botões primários */
  primary: "#F5A623",
  /** #E67E22 — Hover, Links, Ênfase */
  accent: "#E67E22",
  /** #1A1A1A — Textos principais, Fundos escuros */
  dark: "#1A1A1A",
  /** #6B6B6B — Textos secundários */
  gray: "#6B6B6B",
  /** #E5E5E5 — Bordas, Divisores */
  grayLight: "#E5E5E5",
  /** Alias de grayLight — bordas/divisores */
  border: "#E5E5E5",
  /** #FFFFFF — Fundos, Cards */
  white: "#FFFFFF",
  /** #27AE60 — Acesso liberado, Sucesso */
  success: "#27AE60",
  /** #E74C3C — Acesso negado, Erro */
  error: "#E74C3C",

  // ── Aliases semânticos (compatibilidade com telas) ───────
  /** Alias de dark — texto principal */
  text: "#1A1A1A",
  /** Alias de gray — texto secundário */
  textSecondary: "#6B6B6B",
  /** Alias de white — fundo de cards */
  card: "#FFFFFF",

  // ── Variações derivadas (para estados de UI) ─────────────
  primaryLight: "#FFF8E1",
  primaryDark: "#D4911E",
  accentLight: "#FDEBD0",
  accentDark: "#CA6B1B",
  successLight: "#E8F5E9",
  successDark: "#1E8449",
  errorLight: "#FFEBEE",
  errorDark: "#C0392B",
  warningLight: "#FFF3E0",
  warning: "#F39C12",
  warningDark: "#E67E22",
  infoLight: "#E3F2FD",
  info: "#3498DB",
  infoDark: "#2980B9",

  // ── Backgrounds ──────────────────────────────────────────
  background: "#FFFFFF",
  backgroundSecondary: "#F8F9FA",
  backgroundDark: "#1A1A1A",
  backgroundOverlay: "rgba(26, 26, 26, 0.5)",

  // ── Ocupação em tempo real (F3 do PRD) ───────────────────
  /** Indicador visual: Baixa (verde) */
  occupancyLow: "#27AE60",
  /** Indicador visual: Média (amarelo) */
  occupancyMedium: "#F5A623",
  /** Indicador visual: Alta (vermelho) */
  occupancyHigh: "#E74C3C",

  // ── Transparências ───────────────────────────────────────
  transparent: "transparent",
  blackAlpha10: "rgba(0, 0, 0, 0.1)",
  blackAlpha20: "rgba(0, 0, 0, 0.2)",
  blackAlpha50: "rgba(0, 0, 0, 0.5)",
  whiteAlpha50: "rgba(255, 255, 255, 0.5)",
  whiteAlpha80: "rgba(255, 255, 255, 0.8)",
} as const;

export type ColorToken = keyof typeof colors;
