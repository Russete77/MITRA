// ============================================================================
// @mitra/types — Single Source of Truth for TypeScript Types
// ============================================================================
// This package is the canonical source for all shared types in the MITRA
// monorepo. All workspaces (app, admin, backend) should import from here
// instead of maintaining local copies.
// ============================================================================

// ── Enums / Union Types ─────────────────────────────────────────────────────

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

// ── Database Entities ───────────────────────────────────────────────────────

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

// ── Admin Dashboard View Types ──────────────────────────────────────────────

export interface KPIs {
  active_members: number;
  mrr: number;
  today_checkins: number;
  churn_this_month: number;
  pending_payments: number;
  enrollment_rate: number;
}

export interface DashboardGym {
  id: string;
  name: string;
  slug: string;
  current_occupancy: number;
  capacity: number;
  occupancy_pct: number;
  controlid_status: DeviceStatus | "degraded";
}

export interface DashboardDevice {
  id: string;
  gym_id: string;
  status: "online" | "offline";
  firmware_version: string;
  last_heartbeat: string;
  users_count: number;
}

export interface DashboardData {
  kpis: KPIs;
  gyms: DashboardGym[];
  devices: DashboardDevice[];
}

export interface MemberListItem {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  cpf: string | null;
  role: string;
  face_enrolled: boolean;
  home_gym_id: string | null;
  home_gym_name?: string;
  subscription_status: string | null;
  plan_name: string | null;
  plan_type: string | null;
  total_checkins: number;
  current_streak: number;
  last_checkin_at: string | null;
  created_at: string;
}

export interface MemberSubscription {
  id: string;
  plan_id: string;
  plan_name: string;
  plan_type: string;
  status: SubscriptionStatus;
  start_date: string;
  end_date: string | null;
  cancelled_at: string | null;
}

export interface CheckinEntry {
  id: string;
  gym_name: string;
  checked_in_at: string;
  checked_out_at: string | null;
  duration_minutes: number | null;
}

export interface MemberPayment {
  id: string;
  amount: number;
  status: PaymentStatus;
  payment_method: string | null;
  due_date: string;
  paid_at: string | null;
  description: string | null;
}

export interface MemberDetail extends MemberListItem {
  subscriptions: MemberSubscription[];
  recent_checkins: CheckinEntry[];
  payments: MemberPayment[];
}

export interface FinancialOverview {
  mrr: number;
  mrr_change: number;
  total_received_90d: number;
  total_pending: number;
  total_overdue: number;
  churn_rate: number;
  arpu: number;
  by_method: { method: string; total: number; count: number }[];
  daily_revenue: { date: string; amount: number }[];
}

export interface AnalyticsCheckinsByHour {
  hour: number;
  count: number;
}

export interface AnalyticsDailyMetrics {
  date: string;
  checkins: number;
  unique_users: number;
  avg_duration: number;
}

export interface AnalyticsMonthlyMetrics {
  month: string;
  new_members: number;
  cancelled: number;
  revenue: number;
  checkins: number;
}

// ── App-specific View Types ─────────────────────────────────────────────────

export interface AppSubscription {
  id: string;
  user_id: string;
  plan_id: string;
  home_gym_id: string;
  status: SubscriptionStatus;
  start_date: string;
  end_date: string | null;
  plan?: Pick<Plan, "id" | "name" | "slug" | "price" | "multi_gym_access" | "special_classes" | "features" | "description" | "is_active">;
}

export interface AppCheckin {
  id: string;
  user_id: string;
  gym_id: string;
  method: CheckinMethod;
  checked_in_at: string;
  checked_out_at: string | null;
  gym?: Pick<Gym, "id" | "name">;
}

export interface AppPayment {
  id: string;
  user_id: string;
  subscription_id: string;
  amount: number;
  status: PaymentStatus;
  method: PaymentMethod;
  due_date: string;
  paid_at: string | null;
}

// ── AI Coach Types (Legacy — to be deprecated in Phase C) ───────────────

export interface AiCoachRequest {
  goal: 'muscle_gain' | 'fat_loss' | 'endurance' | 'general_fitness';
  days_per_week: number;
  session_duration: 30 | 45 | 60 | 90;
  equipment: 'full_gym' | 'limited' | 'bodyweight';
  injuries?: string;
  preferences?: string;
}

export interface AiCoachExercise {
  name: string;
  muscle_group: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  tempo?: string;
  notes?: string;
  alternatives?: string[];
}

export interface AiCoachDay {
  day_number: number;
  name: string;
  focus: string;
  warmup: string;
  exercises: AiCoachExercise[];
  cooldown: string;
  estimated_duration: number;
}

export interface AiCoachWeeklyPlan {
  name: string;
  description: string;
  days: AiCoachDay[];
  cardio_recommendation: string;
  nutrition_tips: string;
  progression_notes: string;
}

export interface AiCoachPlan {
  id: string;
  user_id: string;
  request: AiCoachRequest;
  plan: AiCoachWeeklyPlan;
  created_at: string;
  feedback_rating?: number;
  feedback_comment?: string;
}

// ── Professor-First Workout System Types ────────────────────────────────

export type PeriodizationType = "single" | "ab" | "abc" | "abcd";
export type WorkoutPlanStatus = "draft" | "active" | "completed" | "archived";
export type DayLabel = "A" | "B" | "C" | "D";
export type ExerciseTechnique = "normal" | "drop_set" | "rest_pause" | "super_set" | "bi_set" | "giant_set" | "FST7" | "myo_reps";
export type NoteCategory = "progress" | "injury" | "preference" | "behavior" | "goal_update";
export type AiDraftStatus = "pending_review" | "approved" | "rejected" | "expired";
export type DifficultyFeedback = "too_easy" | "just_right" | "too_hard";
export type AlertSeverity = "info" | "warning" | "critical";

export interface InstructorProfile {
  id: string;
  user_id: string;
  specialties: string[];
  methodology_notes: string | null;
  preferred_exercises: { exercise_id: string; reason: string }[];
  preferred_rep_ranges: Record<string, string>;
  periodization_style: PeriodizationType;
  default_rest_seconds: number;
  avg_exercises_per_day: number;
  certifications: string[];
  years_experience: number | null;
  ai_profile_embedding: number[] | null;
  embedding_updated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutPlan {
  id: string;
  organization_id: string;
  user_id: string;
  instructor_id: string;
  title: string;
  goal: string | null;
  periodization: PeriodizationType;
  cycle_weeks: number;
  current_week: number;
  status: WorkoutPlanStatus;
  notes: string | null;
  ai_generated: boolean;
  ai_draft_id: string | null;
  ai_approved_by: string | null;
  starts_at: string;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  days?: WorkoutPlanDay[];
  instructor?: Pick<Profile, "id" | "full_name" | "avatar_url">;
  student?: Pick<Profile, "id" | "full_name" | "avatar_url">;
}

export interface WorkoutPlanDay {
  id: string;
  plan_id: string;
  day_label: DayLabel;
  focus: string;
  warmup_instructions: string | null;
  cooldown_instructions: string | null;
  estimated_duration: number | null;
  order_index: number;
  created_at: string;
  // Joined
  exercises?: WorkoutPlanExercise[];
}

export interface WorkoutPlanExercise {
  id: string;
  day_id: string;
  exercise_id: string;
  order_index: number;
  sets: number;
  reps: string;
  load_kg: number | null;
  rest_seconds: number;
  tempo: string | null;
  technique: ExerciseTechnique;
  superset_group: number | null;
  notes: string | null;
  progression_rule: ProgressionRule | null;
  created_at: string;
  // Joined
  exercise?: {
    id: string;
    name: string;
    muscle_group: string;
    equipment: string | null;
    gif_url?: string | null;
  };
}

export interface ProgressionRule {
  type: "linear" | "percentage" | "double_progression" | "wave";
  increment_kg?: number;
  increment_pct?: number;
  condition?: string;
  min_reps?: number;
  max_reps?: number;
}

export interface ExerciseLoadHistory {
  id: string;
  user_id: string;
  exercise_id: string;
  session_id: string | null;
  plan_day_id: string | null;
  set_number: number;
  reps_completed: number | null;
  load_kg: number | null;
  difficulty: DifficultyFeedback | null;
  is_pr: boolean;
  performed_at: string;
}

export interface InstructorStudentNote {
  id: string;
  instructor_id: string;
  student_id: string;
  category: NoteCategory;
  note: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface AiTrainingSnapshot {
  id: string;
  instructor_id: string;
  snapshot_data: Record<string, unknown>;
  plans_analyzed: number;
  students_analyzed: number;
  avg_exercises_per_day: number | null;
  common_techniques: string[];
  common_supersets: { exercise_a: string; exercise_b: string; frequency: number }[] | null;
  embedding: number[] | null;
  model_version: string | null;
  created_at: string;
}

export interface AiDraftPlan {
  id: string;
  organization_id: string;
  instructor_id: string;
  student_id: string;
  plan_data: AiDraftPlanData;
  reasoning: string | null;
  context_used: Record<string, unknown> | null;
  status: AiDraftStatus;
  instructor_feedback: string | null;
  approved_plan_id: string | null;
  llm_model: string | null;
  llm_tokens_used: number | null;
  generation_time_ms: number | null;
  created_at: string;
  reviewed_at: string | null;
  // Joined
  student?: Pick<Profile, "id" | "full_name" | "avatar_url">;
  instructor?: Pick<Profile, "id" | "full_name">;
}

export interface AiDraftPlanData {
  title: string;
  goal: string;
  periodization: PeriodizationType;
  cycle_weeks: number;
  notes: string;
  days: AiDraftDayData[];
}

export interface AiDraftDayData {
  day_label: DayLabel;
  focus: string;
  warmup_instructions: string;
  cooldown_instructions: string;
  estimated_duration: number;
  exercises: AiDraftExerciseData[];
}

export interface AiDraftExerciseData {
  exercise_id: string;
  exercise_name: string;
  muscle_group: string;
  sets: number;
  reps: string;
  load_kg: number | null;
  rest_seconds: number;
  tempo: string | null;
  technique: ExerciseTechnique;
  superset_group: number | null;
  notes: string | null;
  progression_rule: ProgressionRule | null;
}

export interface AiAlert {
  id: string;
  organization_id: string;
  instructor_id: string | null;
  student_id: string | null;
  alert_type: string;
  title: string;
  message: string;
  data: Record<string, unknown>;
  severity: AlertSeverity;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  // Joined
  student?: Pick<Profile, "id" | "full_name" | "avatar_url">;
}

// ── Student Training Overview (view-based) ──────────────────────────────

export interface StudentTrainingOverview {
  student_id: string;
  full_name: string;
  avatar_url: string | null;
  last_checkin_at: string | null;
  current_streak: number;
  organization_id: string;
  active_plan_id: string | null;
  active_plan_title: string | null;
  periodization: PeriodizationType | null;
  current_week: number | null;
  cycle_weeks: number | null;
  instructor_id: string | null;
  plan_started_at: string | null;
  plan_expires_at: string | null;
  sessions_last_7d: number;
  sessions_last_30d: number;
  last_workout_at: string | null;
}

export interface ExercisePR {
  user_id: string;
  exercise_id: string;
  exercise_name: string;
  muscle_group: string;
  pr_load_kg: number;
  pr_reps: number | null;
  pr_date: string;
}

// ── Request/Response types for new API endpoints ────────────────────────

export interface CreateWorkoutPlanRequest {
  student_id: string;
  title: string;
  goal?: string;
  periodization: PeriodizationType;
  cycle_weeks: number;
  notes?: string;
  days: CreateWorkoutPlanDayRequest[];
}

export interface CreateWorkoutPlanDayRequest {
  day_label: DayLabel;
  focus: string;
  warmup_instructions?: string;
  cooldown_instructions?: string;
  estimated_duration?: number;
  exercises: CreateWorkoutPlanExerciseRequest[];
}

export interface CreateWorkoutPlanExerciseRequest {
  exercise_id: string;
  sets: number;
  reps: string;
  load_kg?: number;
  rest_seconds?: number;
  tempo?: string;
  technique?: ExerciseTechnique;
  superset_group?: number;
  notes?: string;
  progression_rule?: ProgressionRule;
}

export interface LogSetRequest {
  session_id: string;
  exercise_id: string;
  plan_exercise_id?: string;
  set_number: number;
  reps: number;
  weight_kg: number;
  difficulty?: DifficultyFeedback;
  is_warmup?: boolean;
  notes?: string;
}

export interface ExerciseFeedbackRequest {
  session_id: string;
  exercise_id: string;
  difficulty: DifficultyFeedback;
  notes?: string;
}

export interface GenerateAiDraftRequest {
  student_id: string;
  goal?: string;
  periodization?: PeriodizationType;
  special_instructions?: string;
}

// ── API Response Envelope ───────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}
