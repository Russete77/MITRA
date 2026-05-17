-- ============================================================================
-- MITRA ACADEMIA - Schema Completo v4.0
-- Plataforma Digital com Verificação Facial Control iD
-- ============================================================================
-- Executar no Supabase SQL Editor ou via CLI (supabase db push)
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_cron";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- Full-text search
CREATE EXTENSION IF NOT EXISTS "unaccent"; -- Slug/diacritics (usado em 00004)

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE subscription_status AS ENUM ('active', 'inactive', 'pending', 'paused', 'cancelled');
CREATE TYPE payment_status AS ENUM ('pending', 'confirmed', 'overdue', 'refunded', 'failed');
CREATE TYPE payment_method AS ENUM ('pix', 'credit_card', 'boleto', 'cash');
CREATE TYPE checkin_method AS ENUM ('facial_controlid', 'manual', 'legacy');
CREATE TYPE booking_status AS ENUM ('confirmed', 'cancelled', 'no_show', 'attended', 'waitlist');
CREATE TYPE equipment_status AS ENUM ('active', 'maintenance', 'broken', 'retired');
CREATE TYPE user_role AS ENUM ('student', 'instructor', 'receptionist', 'manager', 'owner', 'admin');
CREATE TYPE device_status AS ENUM ('online', 'offline', 'contingency', 'maintenance');
CREATE TYPE event_category AS ENUM (
  'access', 'subscription', 'payment', 'workout', 'class', 'admin', 'system', 'controlid'
);

-- ============================================================================
-- 1. ORGANIZATIONS (Multi-tenant para franquias)
-- ============================================================================

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  cnpj TEXT UNIQUE,
  settings JSONB DEFAULT '{}',
  branding JSONB DEFAULT '{"primary_color": "#F5A623", "logo_url": null}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 2. GYMS (Unidades)
-- ============================================================================

CREATE TABLE gyms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'RJ',
  phone TEXT,
  capacity INTEGER NOT NULL DEFAULT 100,
  current_occupancy INTEGER NOT NULL DEFAULT 0,
  operating_hours JSONB DEFAULT '{
    "mon": {"open": "06:00", "close": "22:00"},
    "tue": {"open": "06:00", "close": "22:00"},
    "wed": {"open": "06:00", "close": "22:00"},
    "thu": {"open": "06:00", "close": "22:00"},
    "fri": {"open": "06:00", "close": "22:00"},
    "sat": {"open": "08:00", "close": "14:00"},
    "sun": {"open": "08:00", "close": "12:00"}
  }',
  -- Control iD
  controlid_device_ip TEXT,
  controlid_device_id TEXT,
  controlid_device_model TEXT,
  controlid_firmware TEXT,
  controlid_status device_status DEFAULT 'offline',
  controlid_last_sync TIMESTAMPTZ,
  controlid_portal_id INTEGER,
  --
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(organization_id, slug)
);

CREATE INDEX idx_gyms_org ON gyms(organization_id);

-- ============================================================================
-- 3. PLANS (Planos)
-- ============================================================================

CREATE TABLE plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL, -- 'unico' ou 'total'
  price DECIMAL(10,2) NOT NULL,
  multi_gym_access BOOLEAN NOT NULL DEFAULT FALSE,
  special_classes BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT,
  features JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(organization_id, slug)
);

-- ============================================================================
-- 4. PLAN PRICE HISTORY (Auditoria de preços)
-- ============================================================================

CREATE TABLE plan_price_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  plan_id UUID REFERENCES plans(id) ON DELETE CASCADE,
  price DECIMAL(10,2) NOT NULL,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  changed_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_plan_price_plan ON plan_price_history(plan_id);

-- ============================================================================
-- 5. PROFILES (Extensão do auth.users do Supabase)
-- ============================================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id),
  role user_role NOT NULL DEFAULT 'student',
  full_name TEXT NOT NULL,
  cpf TEXT UNIQUE,
  phone TEXT,
  date_of_birth DATE,
  avatar_url TEXT,
  emergency_contact TEXT,
  emergency_phone TEXT,
  -- Control iD
  controlid_user_id INTEGER,
  face_enrolled BOOLEAN DEFAULT FALSE,
  face_enrolled_at TIMESTAMPTZ,
  face_quality_score FLOAT,
  -- Legacy
  legacy_id INTEGER,
  -- Metadata
  onboarded_at TIMESTAMPTZ,
  last_checkin_at TIMESTAMPTZ,
  total_checkins INTEGER DEFAULT 0,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_profiles_org ON profiles(organization_id);
CREATE INDEX idx_profiles_cpf ON profiles(cpf);
CREATE INDEX idx_profiles_controlid ON profiles(controlid_user_id);
CREATE INDEX idx_profiles_legacy ON profiles(legacy_id);
CREATE INDEX idx_profiles_name_trgm ON profiles USING gin(full_name gin_trgm_ops);

-- ============================================================================
-- 6. USER FACE DATA (Dados de enrollment facial)
-- ============================================================================

CREATE TABLE user_face_data (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  gym_id UUID REFERENCES gyms(id),
  controlid_device_id TEXT,
  enrolled_at TIMESTAMPTZ DEFAULT NOW(),
  template_status TEXT DEFAULT 'active', -- active, expired, failed
  enrollment_method TEXT DEFAULT 'totem', -- totem, app_camera, reception
  image_kept BOOLEAN DEFAULT FALSE, -- LGPD: se foto foi mantida ou só template
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_face_data_user ON user_face_data(user_id);

-- ============================================================================
-- 7. SUBSCRIPTIONS (Assinaturas)
-- ============================================================================

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES plans(id),
  home_gym_id UUID REFERENCES gyms(id),
  status subscription_status NOT NULL DEFAULT 'pending',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  paused_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  -- Asaas
  asaas_subscription_id TEXT,
  -- Control iD
  controlid_group_id INTEGER, -- grupo de acesso no dispositivo
  --
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_subs_user ON subscriptions(user_id);
CREATE INDEX idx_subs_status ON subscriptions(status);
CREATE INDEX idx_subs_plan ON subscriptions(plan_id);
CREATE INDEX idx_subs_gym ON subscriptions(home_gym_id);

-- ============================================================================
-- 8. SUBSCRIPTION CHANGES (Histórico de mudanças)
-- ============================================================================

CREATE TABLE subscription_changes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL, -- 'upgrade', 'downgrade', 'pause', 'cancel', 'reactivate'
  from_plan_id UUID REFERENCES plans(id),
  to_plan_id UUID REFERENCES plans(id),
  from_status subscription_status,
  to_status subscription_status,
  reason TEXT,
  changed_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 9. PAYMENTS (Pagamentos via Asaas)
-- ============================================================================

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES subscriptions(id),
  amount DECIMAL(10,2) NOT NULL,
  status payment_status NOT NULL DEFAULT 'pending',
  method payment_method,
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  -- Asaas
  asaas_payment_id TEXT UNIQUE,
  asaas_invoice_url TEXT,
  asaas_pix_code TEXT,
  asaas_boleto_url TEXT,
  --
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payments_user ON payments(user_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_due ON payments(due_date);
CREATE INDEX idx_payments_asaas ON payments(asaas_payment_id);

-- ============================================================================
-- 10. CHECK-INS (Registros de acesso facial)
-- ============================================================================

CREATE TABLE check_ins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  method checkin_method NOT NULL DEFAULT 'facial_controlid',
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  checked_out_at TIMESTAMPTZ,
  duration_minutes INTEGER,
  -- Control iD
  controlid_device_id TEXT,
  controlid_event_id TEXT,
  controlid_portal_id INTEGER,
  --
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_checkins_user ON check_ins(user_id);
CREATE INDEX idx_checkins_gym ON check_ins(gym_id);
CREATE INDEX idx_checkins_date ON check_ins(checked_in_at);
CREATE INDEX idx_checkins_user_date ON check_ins(user_id, checked_in_at DESC);

-- Particionar por mês para performance (check-ins crescem rápido)
-- Em produção, considerar partitioning por range de checked_in_at

-- ============================================================================
-- 11. WORKOUT TEMPLATES (Modelos de treino)
-- ============================================================================

CREATE TABLE workout_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- 'A', 'B', 'C', 'D' ou 'Peito/Tríceps', etc.
  difficulty TEXT DEFAULT 'intermediate', -- beginner, intermediate, advanced
  description TEXT,
  estimated_duration INTEGER, -- minutos
  created_by UUID REFERENCES profiles(id),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 12. EXERCISES (Catálogo de exercícios)
-- ============================================================================

CREATE TABLE exercises (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  equipment TEXT,
  video_url TEXT, -- YouTube não listado ou Supabase Storage
  thumbnail_url TEXT,
  instructions TEXT,
  difficulty TEXT DEFAULT 'intermediate',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_exercises_muscle ON exercises(muscle_group);

-- ============================================================================
-- 13. WORKOUT TEMPLATE EXERCISES (Exercícios do template)
-- ============================================================================

CREATE TABLE workout_template_exercises (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  template_id UUID REFERENCES workout_templates(id) ON DELETE CASCADE,
  exercise_id UUID REFERENCES exercises(id),
  order_index INTEGER NOT NULL,
  sets INTEGER DEFAULT 3,
  reps TEXT DEFAULT '12', -- pode ser '12', '10-12', 'até falha'
  rest_seconds INTEGER DEFAULT 60,
  load_kg DECIMAL(5,1),
  notes TEXT
);

CREATE INDEX idx_wte_template ON workout_template_exercises(template_id);

-- ============================================================================
-- 14. USER WORKOUT PLANS (Plano atribuído ao aluno)
-- ============================================================================

CREATE TABLE user_workout_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  template_id UUID REFERENCES workout_templates(id),
  assigned_by UUID REFERENCES profiles(id), -- professor
  start_date DATE DEFAULT CURRENT_DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_uwp_user ON user_workout_plans(user_id);

-- ============================================================================
-- 15. WORKOUT SESSIONS (Sessões de treino realizadas)
-- ============================================================================

CREATE TABLE workout_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  template_id UUID REFERENCES workout_templates(id),
  gym_id UUID REFERENCES gyms(id),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_minutes INTEGER,
  exercises_completed INTEGER DEFAULT 0,
  exercises_total INTEGER,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ws_user ON workout_sessions(user_id);
CREATE INDEX idx_ws_date ON workout_sessions(started_at);

-- ============================================================================
-- 16. PHYSICAL ASSESSMENTS (Avaliações físicas)
-- ============================================================================

CREATE TABLE physical_assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  assessed_by UUID REFERENCES profiles(id),
  assessment_date DATE DEFAULT CURRENT_DATE,
  weight_kg DECIMAL(5,2),
  height_cm DECIMAL(5,1),
  body_fat_pct DECIMAL(4,1),
  muscle_mass_kg DECIMAL(5,2),
  bmi DECIMAL(4,1),
  measurements JSONB DEFAULT '{}', -- chest, waist, hips, arms, thighs, etc.
  goals TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_pa_user ON physical_assessments(user_id);

-- ============================================================================
-- 17. CLASS TYPES (Tipos de aulas especiais)
-- ============================================================================

CREATE TABLE class_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL, -- 'Spinning', 'Yoga', 'Funcional', etc.
  description TEXT,
  duration_minutes INTEGER DEFAULT 60,
  max_capacity INTEGER DEFAULT 20,
  requires_plan_total BOOLEAN DEFAULT TRUE,
  color TEXT DEFAULT '#F5A623',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 18. CLASS SCHEDULES (Grade de horários)
-- ============================================================================

CREATE TABLE class_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_type_id UUID REFERENCES class_types(id) ON DELETE CASCADE,
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  instructor_id UUID REFERENCES profiles(id),
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6), -- 0=dom, 1=seg...
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cs_gym ON class_schedules(gym_id);
CREATE INDEX idx_cs_day ON class_schedules(day_of_week);

-- ============================================================================
-- 19. CLASS BOOKINGS (Reservas de aulas)
-- ============================================================================

CREATE TABLE class_bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  class_schedule_id UUID REFERENCES class_schedules(id) ON DELETE CASCADE,
  class_date DATE NOT NULL,
  status booking_status NOT NULL DEFAULT 'confirmed',
  booked_at TIMESTAMPTZ DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ,
  attended_at TIMESTAMPTZ,
  waitlist_position INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cb_user ON class_bookings(user_id);
CREATE INDEX idx_cb_schedule ON class_bookings(class_schedule_id);
CREATE INDEX idx_cb_date ON class_bookings(class_date);
CREATE UNIQUE INDEX idx_cb_unique ON class_bookings(user_id, class_schedule_id, class_date)
  WHERE status != 'cancelled';

-- ============================================================================
-- 20. EQUIPMENT (Inventário de equipamentos)
-- ============================================================================

CREATE TABLE equipment (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL, -- 'cardio', 'strength', 'free_weight', 'functional'
  brand TEXT,
  model TEXT,
  serial_number TEXT,
  status equipment_status DEFAULT 'active',
  purchased_at DATE,
  last_maintenance DATE,
  next_maintenance DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_equipment_gym ON equipment(gym_id);
CREATE INDEX idx_equipment_status ON equipment(status);

-- ============================================================================
-- 21. NOTIFICATIONS (Notificações)
-- ============================================================================

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL, -- 'checkin', 'payment', 'workout', 'promo', 'access_denied', 'system'
  data JSONB DEFAULT '{}',
  read_at TIMESTAMPTZ,
  sent_via TEXT[], -- ['push', 'email', 'sms']
  onesignal_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE read_at IS NULL;

-- ============================================================================
-- 22. EVENTS (Event Store - append-only)
-- ============================================================================

CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category event_category NOT NULL,
  event_type TEXT NOT NULL, -- 'user.checked_in', 'payment.completed', etc.
  aggregate_type TEXT NOT NULL, -- 'user', 'subscription', 'payment', etc.
  aggregate_id UUID NOT NULL,
  actor_id UUID, -- quem causou o evento
  data JSONB NOT NULL DEFAULT '{}',
  metadata JSONB DEFAULT '{}', -- device_id, ip, user_agent, etc.
  gym_id UUID REFERENCES gyms(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_events_type ON events(event_type);
CREATE INDEX idx_events_aggregate ON events(aggregate_type, aggregate_id);
CREATE INDEX idx_events_category ON events(category);
CREATE INDEX idx_events_date ON events(created_at);
CREATE INDEX idx_events_gym ON events(gym_id);
CREATE INDEX idx_events_gym_date ON events(gym_id, created_at);

-- ============================================================================
-- 23. GYM DAILY METRICS (Métricas diárias por academia)
-- ============================================================================

CREATE TABLE gym_daily_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  total_checkins INTEGER DEFAULT 0,
  unique_visitors INTEGER DEFAULT 0,
  peak_hour INTEGER, -- hora do pico (0-23)
  peak_occupancy INTEGER DEFAULT 0,
  avg_occupancy_pct DECIMAL(5,2),
  avg_duration_minutes DECIMAL(5,1),
  new_enrollments INTEGER DEFAULT 0,
  facial_failures INTEGER DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(gym_id, date)
);

CREATE INDEX idx_gdm_gym_date ON gym_daily_metrics(gym_id, date);

-- ============================================================================
-- 24. USER DAILY METRICS (Métricas diárias por usuário)
-- ============================================================================

CREATE TABLE user_daily_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  checkins INTEGER DEFAULT 0,
  workout_sessions INTEGER DEFAULT 0,
  workout_duration_minutes INTEGER DEFAULT 0,
  exercises_completed INTEGER DEFAULT 0,
  classes_attended INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, date)
);

CREATE INDEX idx_udm_user_date ON user_daily_metrics(user_id, date);

-- ============================================================================
-- 25. GYM MONTHLY METRICS (Métricas mensais)
-- ============================================================================

CREATE TABLE gym_monthly_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  total_checkins INTEGER DEFAULT 0,
  unique_visitors INTEGER DEFAULT 0,
  new_members INTEGER DEFAULT 0,
  cancelled_members INTEGER DEFAULT 0,
  churn_rate DECIMAL(5,2),
  mrr DECIMAL(10,2) DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,
  avg_frequency DECIMAL(4,2), -- visitas/aluno/semana
  enrollment_rate DECIMAL(5,2), -- % com face cadastrada
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(gym_id, year, month)
);

-- ============================================================================
-- 26. CONTROL iD DEVICES (Monitoramento dos totens)
-- ============================================================================

CREATE TABLE controlid_devices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  device_ip TEXT NOT NULL,
  device_id TEXT,
  device_model TEXT,
  serial_number TEXT,
  firmware_version TEXT,
  mac_address TEXT,
  operating_mode TEXT DEFAULT 'online_pro', -- standalone, online_pro, online_enterprise
  status device_status DEFAULT 'offline',
  ram_total_mb INTEGER,
  ram_used_mb INTEGER,
  flash_total_mb INTEGER,
  flash_used_mb INTEGER,
  users_count INTEGER DEFAULT 0,
  faces_count INTEGER DEFAULT 0,
  uptime_seconds INTEGER,
  last_heartbeat TIMESTAMPTZ,
  last_sync TIMESTAMPTZ,
  liveness_mode INTEGER DEFAULT 1, -- 0=normal, 1=rigoroso
  led_brightness INTEGER DEFAULT 50,
  webhook_configured BOOLEAN DEFAULT FALSE,
  webhook_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cd_gym ON controlid_devices(gym_id);

-- ============================================================================
-- 27. CONTROLID EVENT LOG (Log bruto de eventos do dispositivo)
-- ============================================================================

CREATE TABLE controlid_event_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  device_id UUID REFERENCES controlid_devices(id),
  gym_id UUID REFERENCES gyms(id),
  controlid_user_id INTEGER,
  user_id UUID REFERENCES profiles(id),
  event_type TEXT NOT NULL, -- 'identification', 'access_granted', 'access_denied', 'door_open', 'turnstile_rotation'
  portal_id INTEGER,
  direction TEXT, -- 'in', 'out'
  confidence FLOAT,
  authorized BOOLEAN,
  denial_reason TEXT,
  raw_payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cel_device ON controlid_event_log(device_id);
CREATE INDEX idx_cel_user ON controlid_event_log(user_id);
CREATE INDEX idx_cel_date ON controlid_event_log(created_at);

-- ============================================================================
-- 28. NOTIFICATION PREFERENCES (Preferências de notificação)
-- ============================================================================

CREATE TABLE notification_preferences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
  checkin_confirmation BOOLEAN DEFAULT TRUE,
  access_denied_alert BOOLEAN DEFAULT TRUE,
  workout_reminder BOOLEAN DEFAULT TRUE,
  payment_reminder BOOLEAN DEFAULT TRUE,
  payment_confirmation BOOLEAN DEFAULT TRUE,
  promo_notifications BOOLEAN DEFAULT TRUE,
  class_reminder BOOLEAN DEFAULT TRUE,
  occupancy_alert BOOLEAN DEFAULT FALSE,
  preferred_reminder_time TIME DEFAULT '18:00',
  push_enabled BOOLEAN DEFAULT TRUE,
  email_enabled BOOLEAN DEFAULT TRUE,
  sms_enabled BOOLEAN DEFAULT FALSE,
  onesignal_player_id TEXT,
  expo_push_token TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Trigger: auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to relevant tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'organizations', 'gyms', 'plans', 'profiles', 'subscriptions',
    'payments', 'controlid_devices', 'notification_preferences'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at()',
      t
    );
  END LOOP;
END;
$$;

-- Function: Registrar evento no Event Store
CREATE OR REPLACE FUNCTION record_event(
  p_category event_category,
  p_event_type TEXT,
  p_aggregate_type TEXT,
  p_aggregate_id UUID,
  p_actor_id UUID DEFAULT NULL,
  p_data JSONB DEFAULT '{}',
  p_metadata JSONB DEFAULT '{}',
  p_gym_id UUID DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  event_id UUID;
BEGIN
  INSERT INTO events (category, event_type, aggregate_type, aggregate_id, actor_id, data, metadata, gym_id)
  VALUES (p_category, p_event_type, p_aggregate_type, p_aggregate_id, p_actor_id, p_data, p_metadata, p_gym_id)
  RETURNING id INTO event_id;
  RETURN event_id;
END;
$$ LANGUAGE plpgsql;

-- Function: Atualizar ocupação da academia
CREATE OR REPLACE FUNCTION update_gym_occupancy(p_gym_id UUID, p_direction TEXT)
RETURNS INTEGER AS $$
DECLARE
  new_occupancy INTEGER;
BEGIN
  IF p_direction = 'in' THEN
    UPDATE gyms SET current_occupancy = GREATEST(current_occupancy + 1, 0) WHERE id = p_gym_id
    RETURNING current_occupancy INTO new_occupancy;
  ELSIF p_direction = 'out' THEN
    UPDATE gyms SET current_occupancy = GREATEST(current_occupancy - 1, 0) WHERE id = p_gym_id
    RETURNING current_occupancy INTO new_occupancy;
  END IF;
  RETURN new_occupancy;
END;
$$ LANGUAGE plpgsql;

-- Function: Validar acesso do aluno (usada pelo webhook Control iD)
CREATE OR REPLACE FUNCTION validate_access(
  p_controlid_user_id INTEGER,
  p_gym_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_user profiles%ROWTYPE;
  v_sub subscriptions%ROWTYPE;
  v_plan plans%ROWTYPE;
  v_overdue_count INTEGER;
BEGIN
  -- Buscar usuário pelo controlid_user_id
  SELECT * INTO v_user FROM profiles WHERE controlid_user_id = p_controlid_user_id;
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('authorized', FALSE, 'reason', 'user_not_found');
  END IF;

  -- Buscar assinatura ativa
  SELECT * INTO v_sub FROM subscriptions
    WHERE user_id = v_user.id AND status = 'active'
    ORDER BY created_at DESC LIMIT 1;
  IF v_sub IS NULL THEN
    RETURN jsonb_build_object('authorized', FALSE, 'reason', 'no_active_subscription', 'user_id', v_user.id, 'user_name', v_user.full_name);
  END IF;

  -- Buscar plano
  SELECT * INTO v_plan FROM plans WHERE id = v_sub.plan_id;

  -- Verificar se plano permite esta unidade
  IF NOT v_plan.multi_gym_access AND v_sub.home_gym_id != p_gym_id THEN
    RETURN jsonb_build_object('authorized', FALSE, 'reason', 'wrong_gym', 'user_id', v_user.id, 'user_name', v_user.full_name, 'home_gym_id', v_sub.home_gym_id, 'plan', v_plan.slug);
  END IF;

  -- Verificar inadimplência (pagamentos vencidos há mais de 5 dias)
  SELECT COUNT(*) INTO v_overdue_count FROM payments
    WHERE user_id = v_user.id AND status = 'overdue' AND due_date < CURRENT_DATE - INTERVAL '5 days';
  IF v_overdue_count > 0 THEN
    RETURN jsonb_build_object('authorized', FALSE, 'reason', 'overdue_payments', 'user_id', v_user.id, 'user_name', v_user.full_name, 'overdue_count', v_overdue_count);
  END IF;

  -- Acesso autorizado
  RETURN jsonb_build_object(
    'authorized', TRUE,
    'user_id', v_user.id,
    'user_name', v_user.full_name,
    'plan', v_plan.slug,
    'avatar_url', v_user.avatar_url
  );
END;
$$ LANGUAGE plpgsql;

-- Function: Processar check-in após autorização
CREATE OR REPLACE FUNCTION process_checkin(
  p_user_id UUID,
  p_gym_id UUID,
  p_controlid_device_id TEXT DEFAULT NULL,
  p_controlid_event_id TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_checkin_id UUID;
BEGIN
  -- Criar registro de check-in
  INSERT INTO check_ins (user_id, gym_id, method, controlid_device_id, controlid_event_id)
  VALUES (p_user_id, p_gym_id, 'facial_controlid', p_controlid_device_id, p_controlid_event_id)
  RETURNING id INTO v_checkin_id;

  -- Atualizar perfil
  UPDATE profiles SET
    last_checkin_at = NOW(),
    total_checkins = total_checkins + 1
  WHERE id = p_user_id;

  -- Incrementar ocupação
  PERFORM update_gym_occupancy(p_gym_id, 'in');

  -- Registrar evento
  PERFORM record_event(
    'access', 'user.checked_in', 'user', p_user_id,
    p_user_id,
    jsonb_build_object('gym_id', p_gym_id, 'method', 'facial_controlid', 'device_id', p_controlid_device_id),
    '{}', p_gym_id
  );

  -- Atualizar métricas diárias do usuário (upsert)
  INSERT INTO user_daily_metrics (user_id, date, checkins)
  VALUES (p_user_id, CURRENT_DATE, 1)
  ON CONFLICT (user_id, date) DO UPDATE SET checkins = user_daily_metrics.checkins + 1;

  -- Atualizar métricas diárias da academia (upsert)
  INSERT INTO gym_daily_metrics (gym_id, date, total_checkins)
  VALUES (p_gym_id, CURRENT_DATE, 1)
  ON CONFLICT (gym_id, date) DO UPDATE SET total_checkins = gym_daily_metrics.total_checkins + 1;

  RETURN v_checkin_id;
END;
$$ LANGUAGE plpgsql;

-- Function: Atualizar streak do aluno
CREATE OR REPLACE FUNCTION update_user_streak(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
  v_streak INTEGER := 0;
  v_date DATE := CURRENT_DATE;
  v_found BOOLEAN;
BEGIN
  LOOP
    SELECT EXISTS(
      SELECT 1 FROM check_ins WHERE user_id = p_user_id AND checked_in_at::DATE = v_date
    ) INTO v_found;

    IF v_found THEN
      v_streak := v_streak + 1;
      v_date := v_date - 1;
    ELSE
      EXIT;
    END IF;
  END LOOP;

  UPDATE profiles SET
    current_streak = v_streak,
    longest_streak = GREATEST(longest_streak, v_streak)
  WHERE id = p_user_id;

  RETURN v_streak;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE physical_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_face_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_daily_metrics ENABLE ROW LEVEL SECURITY;

-- Helper: verificar se usuário é staff (recepção, gerente, dono, admin)
CREATE OR REPLACE FUNCTION is_staff(user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS(
    SELECT 1 FROM profiles WHERE id = user_id AND role IN ('receptionist', 'manager', 'owner', 'admin', 'instructor')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Profiles: aluno vê próprio perfil, staff vê todos da org
CREATE POLICY profiles_select ON profiles FOR SELECT USING (
  id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY profiles_update ON profiles FOR UPDATE USING (
  id = auth.uid() OR is_staff(auth.uid())
);

-- Subscriptions: aluno vê própria, staff vê todas
CREATE POLICY subs_select ON subscriptions FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY subs_insert ON subscriptions FOR INSERT WITH CHECK (
  is_staff(auth.uid())
);
CREATE POLICY subs_update ON subscriptions FOR UPDATE USING (
  is_staff(auth.uid())
);

-- Check-ins: aluno vê próprios, staff vê todos
CREATE POLICY checkins_select ON check_ins FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY checkins_insert ON check_ins FOR INSERT WITH CHECK (
  is_staff(auth.uid()) OR user_id = auth.uid()
);

-- Payments: aluno vê próprios, staff vê todos
CREATE POLICY payments_select ON payments FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY payments_insert ON payments FOR INSERT WITH CHECK (
  is_staff(auth.uid())
);

-- Workout sessions: aluno vê próprias, staff vê todas
CREATE POLICY ws_select ON workout_sessions FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY ws_insert ON workout_sessions FOR INSERT WITH CHECK (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY ws_update ON workout_sessions FOR UPDATE USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);

-- Physical assessments: aluno vê próprias
CREATE POLICY pa_select ON physical_assessments FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY pa_insert ON physical_assessments FOR INSERT WITH CHECK (
  is_staff(auth.uid())
);

-- Class bookings: aluno vê próprias
CREATE POLICY cb_select ON class_bookings FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY cb_insert ON class_bookings FOR INSERT WITH CHECK (
  user_id = auth.uid() OR is_staff(auth.uid())
);
CREATE POLICY cb_update ON class_bookings FOR UPDATE USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);

-- Notifications: aluno vê próprias
CREATE POLICY notif_select ON notifications FOR SELECT USING (
  user_id = auth.uid()
);
CREATE POLICY notif_update ON notifications FOR UPDATE USING (
  user_id = auth.uid()
);

-- Notification preferences: aluno vê/edita próprias
CREATE POLICY np_select ON notification_preferences FOR SELECT USING (user_id = auth.uid());
CREATE POLICY np_insert ON notification_preferences FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY np_update ON notification_preferences FOR UPDATE USING (user_id = auth.uid());

-- Face data: aluno vê próprios
CREATE POLICY fd_select ON user_face_data FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);

-- User workout plans: aluno vê próprios
CREATE POLICY uwp_select ON user_workout_plans FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);

-- User daily metrics: aluno vê próprias
CREATE POLICY udm_select ON user_daily_metrics FOR SELECT USING (
  user_id = auth.uid() OR is_staff(auth.uid())
);

-- Tabelas públicas (leitura para todos autenticados)
-- gyms, plans, exercises, class_types, class_schedules, workout_templates, workout_template_exercises
ALTER TABLE gyms ENABLE ROW LEVEL SECURITY;
CREATE POLICY gyms_select ON gyms FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY gyms_modify ON gyms FOR ALL USING (is_staff(auth.uid()));

ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plans_select ON plans FOR SELECT TO authenticated USING (TRUE);

ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY exercises_select ON exercises FOR SELECT TO authenticated USING (TRUE);

ALTER TABLE class_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY ct_select ON class_types FOR SELECT TO authenticated USING (TRUE);

ALTER TABLE class_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY css_select ON class_schedules FOR SELECT TO authenticated USING (TRUE);

ALTER TABLE workout_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY wt_select ON workout_templates FOR SELECT TO authenticated USING (TRUE);

ALTER TABLE workout_template_exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY wte_select ON workout_template_exercises FOR SELECT TO authenticated USING (TRUE);

-- Service role (Edge Functions) tem acesso total via service_role key

-- ============================================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, organization_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    (SELECT id FROM organizations LIMIT 1) -- MITRA single org por enquanto
  );

  -- Criar preferências de notificação padrão
  INSERT INTO notification_preferences (user_id) VALUES (NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================================
-- REALTIME (habilitar para tabelas que precisam de updates em tempo real)
-- ============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE gyms;           -- ocupação em tempo real
ALTER PUBLICATION supabase_realtime ADD TABLE check_ins;       -- feed de check-ins
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;   -- notificações ao vivo

-- ============================================================================
-- pg_cron JOBS (substituem Trigger.dev - custo zero)
-- ============================================================================

-- Sync com dispositivos Control iD a cada 5 minutos
-- (será implementado como Edge Function chamada via pg_cron)
-- SELECT cron.schedule('controlid-sync', '*/5 * * * *',
--   $$SELECT net.http_post('https://<project>.supabase.co/functions/v1/controlid-sync', '{}', '{"Authorization": "Bearer <service_role_key>"}')$$
-- );

-- Calcular métricas diárias às 23:59
-- SELECT cron.schedule('daily-metrics', '59 23 * * *',
--   $$SELECT net.http_post('https://<project>.supabase.co/functions/v1/calculate-metrics', '{}', '{"Authorization": "Bearer <service_role_key>"}')$$
-- );

-- Reset de ocupação à meia-noite (segurança)
SELECT cron.schedule('reset-occupancy', '0 0 * * *',
  $$UPDATE gyms SET current_occupancy = 0$$
);

-- ============================================================================
-- FIM DO SCHEMA
-- ============================================================================
