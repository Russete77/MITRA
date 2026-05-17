// ============================================================================
// MITRA Admin — Centralized Status Badge Constants
// ============================================================================

/** Subscription status → badge CSS class */
export const SUBSCRIPTION_STATUS_BADGE: Record<string, string> = {
  active: "badge-success",
  cancelled: "badge-error",
  paused: "badge-warning",
  expired: "badge-default",
  inactive: "badge-default",
  pending: "badge-warning",
};

/** Payment status → badge CSS class */
export const PAYMENT_STATUS_BADGE: Record<string, string> = {
  paid: "badge-success",
  confirmed: "badge-success",
  pending: "badge-warning",
  overdue: "badge-error",
  refunded: "badge-default",
  cancelled: "badge-default",
  failed: "badge-error",
};

/** Combined status badge (subscription + payment) */
export const STATUS_BADGE: Record<string, string> = {
  ...SUBSCRIPTION_STATUS_BADGE,
  ...PAYMENT_STATUS_BADGE,
};

/** Subscription status → human-readable label */
export const SUBSCRIPTION_STATUS_LABEL: Record<string, string> = {
  active: "Ativo",
  cancelled: "Cancelado",
  paused: "Pausado",
  expired: "Expirado",
  inactive: "Inativo",
  pending: "Pendente",
};

/** Payment status → human-readable label */
export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  paid: "Pago",
  confirmed: "Confirmado",
  pending: "Pendente",
  overdue: "Em atraso",
  refunded: "Reembolsado",
  cancelled: "Cancelado",
  failed: "Falhou",
};
