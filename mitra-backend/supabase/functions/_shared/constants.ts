// ============================================================================
// MITRA - Business Constants (TD-006)
// ============================================================================
// Todas as constantes de negócio centralizadas e documentadas.
// Nunca use magic numbers inline — importe daqui.
// ============================================================================

// ── Pagamentos ──────────────────────────────────────────────
/** Dias após vencimento para marcar como overdue */
export const OVERDUE_THRESHOLD_DAYS = 0;

/** Dias de atraso para bloquear acesso nos dispositivos Control iD */
export const DEVICE_BLOCK_THRESHOLD_DAYS = 5;

/** Dias de atraso para pausar a assinatura automaticamente */
export const SUBSCRIPTION_PAUSE_THRESHOLD_DAYS = 15;

/** Dias de antecedência para enviar lembrete de pagamento */
export const PAYMENT_REMINDER_DAYS_BEFORE = 3;

/** Dias de validade do boleto/PIX após criação */
export const PAYMENT_DUE_DAYS = 3;

// ── Paginação ───────────────────────────────────────────────
/** Limite padrão de itens por página (admin) */
export const DEFAULT_PAGE_SIZE_ADMIN = 25;

/** Limite padrão de itens por página (app) */
export const DEFAULT_PAGE_SIZE_APP = 20;

/** Limite máximo de itens por página */
export const MAX_PAGE_SIZE = 100;

/** Limite padrão para listagens de histórico */
export const DEFAULT_HISTORY_LIMIT = 50;

/** Limite para exportações de relatórios */
export const REPORT_EXPORT_LIMIT = 500;

// ── Control iD ──────────────────────────────────────────────
/** Faixa mínima para IDs de usuário no Control iD */
export const CONTROLID_USER_ID_MIN = 10000;

/** Faixa máxima para IDs de usuário no Control iD */
export const CONTROLID_USER_ID_MAX = 99999;

// ── Analytics ───────────────────────────────────────────────
/** Período padrão em dias para análises */
export const DEFAULT_ANALYTICS_DAYS = 30;

/** Período em dias para overview financeiro */
export const FINANCIAL_OVERVIEW_DAYS = 90;

// ── Notificações ────────────────────────────────────────────
/** Limite padrão de notificações por página */
export const DEFAULT_NOTIFICATIONS_LIMIT = 30;

// ── Roles permitidas ────────────────────────────────────────
export const STAFF_ROLES = ["receptionist", "manager", "owner", "admin"] as const;
export const ADMIN_ROLES = ["owner", "admin"] as const;

export type StaffRole = typeof STAFF_ROLES[number];
export type AdminRole = typeof ADMIN_ROLES[number];
