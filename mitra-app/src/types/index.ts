// ============================================================================
// MITRA App — Types (re-exported from @mitra/types)
// ============================================================================
// Single source of truth: @mitra/types package
// Add app-specific view types below if needed.
// ============================================================================

export type {
  SubscriptionStatus,
  PaymentStatus,
  PaymentMethod,
  CheckinMethod,
  BookingStatus,
  UserRole,
  Profile,
  Gym,
  Plan,
  Subscription,
  Payment,
  CheckIn,
  ApiResponse,
  // App-specific views
  AppSubscription,
  AppCheckin,
  AppPayment,
} from "@mitra/types";

// ── App-specific aliases (backward compat) ──────────────────────────────────

// These re-exports maintain backward compatibility with existing imports.
// New code should import directly from @mitra/types.
export type { AppCheckin as Checkin } from "@mitra/types";
