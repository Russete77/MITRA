// ============================================================================
// MITRA - Database Types
// ============================================================================
// NOTE: The canonical source of truth is now @mitra/types (mitra-types/src/).
// Since the backend uses Deno (not npm workspaces), we keep this file but it
// should be kept in sync with @mitra/types. When running `supabase gen types`,
// update BOTH this file and @mitra/types.
// ============================================================================

export type SubscriptionStatus = "active" | "inactive" | "pending" | "paused" | "cancelled";
export type PaymentStatus = "pending" | "confirmed" | "overdue" | "refunded" | "failed";
export type PaymentMethod = "pix" | "credit_card" | "boleto" | "cash";
export type CheckinMethod = "facial_controlid" | "manual" | "legacy";
export type BookingStatus = "confirmed" | "cancelled" | "no_show" | "attended" | "waitlist";
export type EquipmentStatus = "active" | "maintenance" | "broken" | "retired";
export type UserRole = "student" | "instructor" | "receptionist" | "manager" | "owner" | "admin";
export type StaffRole = "receptionist" | "manager" | "owner" | "admin";
export type DeviceStatus = "online" | "offline" | "contingency" | "maintenance";
export type EventCategory =
  | "access"
  | "subscription"
  | "payment"
  | "workout"
  | "class"
  | "admin"
  | "system"
  | "controlid";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  cnpj: string | null;
  settings: Record<string, unknown>;
  branding: { primary_color: string; logo_url: string | null };
  created_at: string;
  updated_at: string;
}

export interface Gym {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  address: string | null;
  city: string | null;
  state: string;
  phone: string | null;
  capacity: number;
  current_occupancy: number;
  operating_hours: Record<string, { open: string; close: string }>;
  controlid_device_ip: string | null;
  controlid_device_id: string | null;
  controlid_device_model: string | null;
  controlid_firmware: string | null;
  controlid_status: DeviceStatus;
  controlid_last_sync: string | null;
  controlid_portal_id: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Plan {
  id: string;
  organization_id: string;
  name: string;
  slug: "unico" | "total";
  price: number;
  multi_gym_access: boolean;
  special_classes: boolean;
  description: string | null;
  features: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  organization_id: string | null;
  role: UserRole;
  full_name: string;
  cpf: string | null;
  phone: string | null;
  date_of_birth: string | null;
  avatar_url: string | null;
  emergency_contact: string | null;
  emergency_phone: string | null;
  controlid_user_id: number | null;
  face_enrolled: boolean;
  face_enrolled_at: string | null;
  face_quality_score: number | null;
  legacy_id: number | null;
  onboarded_at: string | null;
  last_checkin_at: string | null;
  total_checkins: number;
  current_streak: number;
  longest_streak: number;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan_id: string;
  home_gym_id: string;
  status: SubscriptionStatus;
  start_date: string;
  end_date: string | null;
  paused_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  asaas_subscription_id: string | null;
  controlid_group_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  user_id: string;
  subscription_id: string | null;
  amount: number;
  status: PaymentStatus;
  method: PaymentMethod | null;
  due_date: string;
  paid_at: string | null;
  asaas_payment_id: string | null;
  asaas_invoice_url: string | null;
  asaas_pix_code: string | null;
  asaas_boleto_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CheckIn {
  id: string;
  user_id: string;
  gym_id: string;
  method: CheckinMethod;
  checked_in_at: string;
  checked_out_at: string | null;
  duration_minutes: number | null;
  controlid_device_id: string | null;
  controlid_event_id: string | null;
  controlid_portal_id: number | null;
  created_at: string;
}

export interface Event {
  id: string;
  category: EventCategory;
  event_type: string;
  aggregate_type: string;
  aggregate_id: string;
  actor_id: string | null;
  data: Record<string, unknown>;
  metadata: Record<string, unknown>;
  gym_id: string | null;
  created_at: string;
}

export interface ControlIdDevice {
  id: string;
  gym_id: string;
  device_ip: string;
  device_id: string | null;
  device_model: string | null;
  serial_number: string | null;
  firmware_version: string | null;
  mac_address: string | null;
  operating_mode: string;
  status: DeviceStatus;
  ram_total_mb: number | null;
  ram_used_mb: number | null;
  flash_total_mb: number | null;
  flash_used_mb: number | null;
  users_count: number;
  faces_count: number;
  uptime_seconds: number | null;
  last_heartbeat: string | null;
  last_sync: string | null;
  liveness_mode: number;
  led_brightness: number;
  webhook_configured: boolean;
  webhook_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  data: Record<string, unknown>;
  read_at: string | null;
  sent_via: string[];
  onesignal_id: string | null;
  created_at: string;
}

// ── Control iD API Types ────────────────────────────────────────────────────

export interface ControlIdLoginRequest {
  login: string;
  password: string;
}

export interface ControlIdLoginResponse {
  session: string;
}

export interface ControlIdWebhookPayload {
  device_id: string;
  portal_id?: number;
  user_id?: number;
  event_type: string;
  timestamp?: string;
  photo?: string;
  direction?: string;
  confidence?: number;
}

export interface ControlIdAccessResponse {
  authorized: boolean;
  user_name?: string;
  user_id?: string;
  message?: string;
  reason?: string;
}

export interface ControlIdSystemInfo {
  serial_number: string;
  firmware_version: string;
  mac_address: string;
  ip_address: string;
  ram_size: number;
  ram_used: number;
  flash_size: number;
  flash_used: number;
  uptime: number;
  operating_mode: string;
  users_count: number;
}
