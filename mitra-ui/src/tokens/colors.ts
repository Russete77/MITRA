// ============================================================================
// MITRA Design System - Paleta de Cores
// ============================================================================
// Conforme Documento Técnico v4.0, Seção 5.1, Tabela 26
// ============================================================================

export const colors = {
  // ── Cores Principais (Tabela 26) ──────────────────────────
  /** #F5D90A — CTAs, Destaques, Botões primários */
  primary: "#F5D90A",
  /** #8A7A00 — Deep golden, distinct from primary; readable as link/emphasis on light bg */
  accent: "#8A7A00",
  /** #0A0A0A — Textos principais, Fundos escuros */
  dark: "#0A0A0A",
  /** #6B6B6B — Textos secundários */
  gray: "#6B6B6B",
  /** #E5E5E2 — Bordas, Divisores */
  grayLight: "#E5E5E2",
  /** Alias de grayLight — bordas/divisores */
  border: "#E5E5E2",
  /** #FFFFFF — Fundos, Cards */
  white: "#FFFFFF",
  /** #1F8A5B — Acesso liberado, Sucesso */
  success: "#1F8A5B",
  /** #E5484D — Acesso negado, Erro */
  error: "#E5484D",

  // ── Aliases semânticos (compatibilidade com telas) ───────
  /** Alias de dark — texto principal */
  text: "#0A0A0A",
  /** Alias de gray — texto secundário */
  textSecondary: "#6B6B6B",
  /** Alias de white — fundo de cards */
  card: "#FFFFFF",

  // ── Variações derivadas (para estados de UI) ─────────────
  primaryLight: "#FFF9CC",
  primaryDark: "#D4B800",
  accentLight: "#FFF9CC",
  accentDark: "#6B5E00",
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
  background: "#FAFAF7",
  backgroundSecondary: "#F2F1EC",
  backgroundDark: "#0A0A0A",
  backgroundOverlay: "rgba(10, 10, 10, 0.5)",

  // ── Ocupação em tempo real (F3 do PRD) ───────────────────
  /** Indicador visual: Baixa (verde) */
  occupancyLow: "#1F8A5B",
  /** Indicador visual: Média (amarelo) */
  occupancyMedium: "#F5D90A",
  /** Indicador visual: Alta (vermelho) */
  occupancyHigh: "#E5484D",

  // ── Transparências ───────────────────────────────────────
  transparent: "transparent",
  blackAlpha10: "rgba(0, 0, 0, 0.1)",
  blackAlpha20: "rgba(0, 0, 0, 0.2)",
  blackAlpha50: "rgba(0, 0, 0, 0.5)",
  whiteAlpha50: "rgba(255, 255, 255, 0.5)",
  whiteAlpha80: "rgba(255, 255, 255, 0.8)",

  // ── MITRA brand aliases (design-ref/mitra-ds.jsx) ────────
  yellow: "#F5D90A",
  yellowDeep: "#D4B800",
  yellowSoft: "#FFF9CC",
  ink: "#0A0A0A",
  ink70: "#3A3A3A",
  ink50: "#6B6B6B",
  ink30: "#A8A8A8",
  ink10: "#E5E5E2",
  paper: "#FAFAF7",
  paperDeep: "#F2F1EC",
} as const;

export type ColorToken = keyof typeof colors;
