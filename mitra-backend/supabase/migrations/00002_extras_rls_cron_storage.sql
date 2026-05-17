-- ============================================================================
-- MITRA ACADEMIA - Migration 00002
-- ============================================================================
-- RLS policies extras, storage buckets, cron jobs completos,
-- functions SQL adicionais, LGPD compliance
-- ============================================================================

-- ════════════════════════════════════════════════════════════════
-- 0.0 EXTENSION pg_net (necessária para os cron jobs net.http_post)
-- ════════════════════════════════════════════════════════════════
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ════════════════════════════════════════════════════════════════
-- 0. OVERLOAD is_staff() sem parâmetro (usa auth.uid() implícito)
-- ════════════════════════════════════════════════════════════════
-- A migration 00001 criou is_staff(user_id UUID).
-- Esta migration usa is_staff() sem argumento em todas as policies RLS.

CREATE OR REPLACE FUNCTION is_staff()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS(
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND role IN ('receptionist', 'manager', 'owner', 'admin', 'instructor')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ════════════════════════════════════════════════════════════════
-- 0.1 TABELA workout_session_sets (faltou na migration 00001)
-- ════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS workout_session_sets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id UUID REFERENCES exercises(id),
  set_number INTEGER NOT NULL,
  reps INTEGER,
  weight_kg NUMERIC(6,2),
  duration_seconds INTEGER,
  rest_seconds INTEGER,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_wss_session ON workout_session_sets(session_id);
CREATE INDEX idx_wss_exercise ON workout_session_sets(exercise_id);

-- ════════════════════════════════════════════════════════════════
-- 1. STORAGE BUCKETS
-- ════════════════════════════════════════════════════════════════

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
  ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('exercise-videos', 'exercise-videos', true, 52428800, ARRAY['video/mp4', 'video/webm']),
  ('face-photos', 'face-photos', false, 5242880, ARRAY['image/jpeg', 'image/png']),
  ('documents', 'documents', false, 10485760, ARRAY['application/pdf', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

-- Storage policies: avatars (público leitura, autenticado upload)
CREATE POLICY "Avatars são públicos para leitura" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Usuários podem fazer upload de avatar" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Usuários podem atualizar próprio avatar" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Usuários podem deletar próprio avatar" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage policies: exercise-videos (público leitura, staff upload)
CREATE POLICY "Videos de exercícios são públicos" ON storage.objects
  FOR SELECT USING (bucket_id = 'exercise-videos');

CREATE POLICY "Staff pode fazer upload de videos" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'exercise-videos'
    AND is_staff()
  );

-- Storage policies: face-photos (privado, apenas staff)
CREATE POLICY "Staff pode ver fotos faciais" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'face-photos'
    AND is_staff()
  );

CREATE POLICY "Sistema pode salvar fotos faciais" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'face-photos'
    AND (auth.role() = 'authenticated' OR auth.role() = 'service_role')
  );

-- Storage policies: documents
CREATE POLICY "Próprio usuário pode ver documentos" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR is_staff()
    )
  );

-- ════════════════════════════════════════════════════════════════
-- 2. RLS POLICIES ADICIONAIS
-- ════════════════════════════════════════════════════════════════

-- gym_daily_metrics: apenas staff
ALTER TABLE gym_daily_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff pode ver métricas diárias" ON gym_daily_metrics
  FOR SELECT USING (is_staff());
CREATE POLICY "Sistema pode inserir métricas" ON gym_daily_metrics
  FOR ALL USING (auth.role() = 'service_role');

-- gym_monthly_metrics: apenas staff
ALTER TABLE gym_monthly_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff pode ver métricas mensais" ON gym_monthly_metrics
  FOR SELECT USING (is_staff());
CREATE POLICY "Sistema pode inserir métricas mensais" ON gym_monthly_metrics
  FOR ALL USING (auth.role() = 'service_role');

-- user_daily_metrics: próprio user ou staff
ALTER TABLE user_daily_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprias métricas diárias" ON user_daily_metrics
  FOR SELECT USING (user_id = auth.uid() OR is_staff());
CREATE POLICY "Sistema pode inserir métricas de user" ON user_daily_metrics
  FOR ALL USING (auth.role() = 'service_role');

-- equipment: public read, staff write
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver equipamentos" ON equipment
  FOR SELECT USING (true);
CREATE POLICY "Staff pode gerenciar equipamentos" ON equipment
  FOR ALL USING (is_staff());

-- controlid_devices: apenas staff
ALTER TABLE controlid_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff pode ver dispositivos" ON controlid_devices
  FOR SELECT USING (is_staff());
CREATE POLICY "Staff pode gerenciar dispositivos" ON controlid_devices
  FOR ALL USING (is_staff() AND (
    SELECT role FROM profiles WHERE id = auth.uid()
  ) IN ('owner', 'admin'));

-- controlid_event_log: apenas staff
ALTER TABLE controlid_event_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff pode ver log de eventos Control iD" ON controlid_event_log
  FOR SELECT USING (is_staff());

-- events: staff pode ler, sistema pode inserir
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff pode ver eventos" ON events
  FOR SELECT USING (is_staff());
CREATE POLICY "Autenticados podem inserir eventos" ON events
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

-- plan_price_history: público leitura
ALTER TABLE plan_price_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver histórico de preços" ON plan_price_history
  FOR SELECT USING (true);

-- class_types: público leitura, staff escrita
ALTER TABLE class_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver tipos de aula" ON class_types
  FOR SELECT USING (true);
CREATE POLICY "Staff pode gerenciar tipos de aula" ON class_types
  FOR ALL USING (is_staff());

-- class_schedules: público leitura, staff escrita
ALTER TABLE class_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver agenda de aulas" ON class_schedules
  FOR SELECT USING (true);
CREATE POLICY "Staff pode gerenciar agenda" ON class_schedules
  FOR ALL USING (is_staff());

-- class_bookings: own + staff
ALTER TABLE class_bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprias reservas" ON class_bookings
  FOR SELECT USING (user_id = auth.uid() OR is_staff());
CREATE POLICY "Usuário pode criar reserva" ON class_bookings
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Usuário pode cancelar própria reserva" ON class_bookings
  FOR UPDATE USING (user_id = auth.uid() OR is_staff());

-- exercises: público leitura, staff escrita
ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver exercícios" ON exercises
  FOR SELECT USING (true);
CREATE POLICY "Staff pode gerenciar exercícios" ON exercises
  FOR ALL USING (is_staff());

-- workout_templates: público leitura, staff escrita
ALTER TABLE workout_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver templates de treino" ON workout_templates
  FOR SELECT USING (true);
CREATE POLICY "Staff pode gerenciar templates" ON workout_templates
  FOR ALL USING (is_staff());

-- workout_template_exercises
ALTER TABLE workout_template_exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver exercícios de template" ON workout_template_exercises
  FOR SELECT USING (true);
CREATE POLICY "Staff pode gerenciar exercícios de template" ON workout_template_exercises
  FOR ALL USING (is_staff());

-- user_workout_plans: own + staff
ALTER TABLE user_workout_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprios planos de treino" ON user_workout_plans
  FOR SELECT USING (user_id = auth.uid() OR is_staff());
CREATE POLICY "Staff pode atribuir planos de treino" ON user_workout_plans
  FOR ALL USING (is_staff());

-- workout_sessions: own + staff
ALTER TABLE workout_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprias sessões" ON workout_sessions
  FOR SELECT USING (user_id = auth.uid() OR is_staff());
CREATE POLICY "Usuário pode criar sessão" ON workout_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Usuário pode atualizar própria sessão" ON workout_sessions
  FOR UPDATE USING (user_id = auth.uid());

-- workout_session_sets: own + staff
ALTER TABLE workout_session_sets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprios sets" ON workout_session_sets
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM workout_sessions ws WHERE ws.id = session_id AND (ws.user_id = auth.uid() OR is_staff()))
  );
CREATE POLICY "Usuário pode registrar sets" ON workout_session_sets
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM workout_sessions ws WHERE ws.id = session_id AND ws.user_id = auth.uid())
  );

-- physical_assessments: own + staff
ALTER TABLE physical_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprias avaliações" ON physical_assessments
  FOR SELECT USING (user_id = auth.uid() OR is_staff());
CREATE POLICY "Staff pode criar avaliações" ON physical_assessments
  FOR INSERT WITH CHECK (is_staff());

-- notification_preferences: own
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprias preferências np2" ON notification_preferences
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Usuário pode atualizar próprias preferências np2" ON notification_preferences
  FOR ALL USING (user_id = auth.uid());

-- user_face_data: own + staff
ALTER TABLE user_face_data ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuário pode ver próprios dados faciais fd2" ON user_face_data
  FOR SELECT USING (user_id = auth.uid() OR is_staff());
CREATE POLICY "Sistema pode gerenciar dados faciais" ON user_face_data
  FOR ALL USING (auth.role() = 'service_role' OR is_staff());

-- ════════════════════════════════════════════════════════════════
-- 3. FUNCTIONS SQL ADICIONAIS
-- ════════════════════════════════════════════════════════════════

-- LGPD: Exportar todos os dados de um usuário
CREATE OR REPLACE FUNCTION export_user_data(target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'profile', (SELECT row_to_json(p) FROM profiles p WHERE p.id = target_user_id),
    'subscriptions', (SELECT coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb) FROM subscriptions s WHERE s.user_id = target_user_id),
    'payments', (SELECT coalesce(jsonb_agg(row_to_json(pay)), '[]'::jsonb) FROM payments pay WHERE pay.user_id = target_user_id),
    'check_ins', (SELECT coalesce(jsonb_agg(row_to_json(ci)), '[]'::jsonb) FROM check_ins ci WHERE ci.user_id = target_user_id),
    'workout_sessions', (SELECT coalesce(jsonb_agg(row_to_json(ws)), '[]'::jsonb) FROM workout_sessions ws WHERE ws.user_id = target_user_id),
    'notifications', (SELECT coalesce(jsonb_agg(row_to_json(n)), '[]'::jsonb) FROM notifications n WHERE n.user_id = target_user_id),
    'physical_assessments', (SELECT coalesce(jsonb_agg(row_to_json(pa)), '[]'::jsonb) FROM physical_assessments pa WHERE pa.user_id = target_user_id),
    'face_data', (SELECT coalesce(jsonb_agg(row_to_json(fd)), '[]'::jsonb) FROM user_face_data fd WHERE fd.user_id = target_user_id),
    'exported_at', now()
  ) INTO result;

  -- Registrar evento de exportação LGPD
  INSERT INTO events (category, event_type, aggregate_type, aggregate_id, data, metadata)
  VALUES ('admin', 'lgpd_data_export', 'user', target_user_id, '{}', jsonb_build_object('exported_by', auth.uid()));

  RETURN result;
END;
$$;

-- LGPD: Anonimizar dados de um usuário (right to be forgotten)
CREATE OR REPLACE FUNCTION anonymize_user(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Anonimizar perfil
  UPDATE profiles SET
    full_name = 'Usuário Removido',
    cpf = NULL,
    phone = NULL,
    date_of_birth = NULL,
    avatar_url = NULL,
    emergency_contact = NULL,
    emergency_phone = NULL,
    face_enrolled = false,
    face_enrolled_at = NULL,
    face_quality_score = NULL
  WHERE id = target_user_id;

  -- Remover dados faciais
  DELETE FROM user_face_data WHERE user_id = target_user_id;

  -- Remover notificações
  DELETE FROM notifications WHERE user_id = target_user_id;

  -- Remover preferências
  DELETE FROM notification_preferences WHERE user_id = target_user_id;

  -- Registrar evento
  INSERT INTO events (category, event_type, aggregate_type, aggregate_id, data, metadata)
  VALUES ('admin', 'lgpd_user_anonymized', 'user', target_user_id, '{}', jsonb_build_object('anonymized_by', auth.uid()));

  RETURN true;
END;
$$;

-- Promover waitlist: quando alguém cancela reserva, promover próximo da fila
CREATE OR REPLACE FUNCTION promote_waitlist()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  next_booking RECORD;
BEGIN
  IF NEW.status = 'cancelled' AND OLD.status = 'confirmed' THEN
    -- Buscar próximo na waitlist
    SELECT * INTO next_booking
    FROM class_bookings
    WHERE class_schedule_id = NEW.class_schedule_id
      AND status = 'waitlist'
    ORDER BY created_at ASC
    LIMIT 1;

    IF FOUND THEN
      UPDATE class_bookings SET status = 'confirmed' WHERE id = next_booking.id;

      -- Notificar
      -- (a contagem de vagas é derivada de class_bookings; class_schedules
      --  não possui coluna current_bookings, portanto não há UPDATE aqui)
      INSERT INTO notifications (user_id, title, body, type, data)
      VALUES (
        next_booking.user_id,
        'Vaga confirmada!',
        'Uma vaga abriu e sua reserva foi confirmada automaticamente.',
        'class_promoted',
        jsonb_build_object('schedule_id', NEW.class_schedule_id, 'booking_id', next_booking.id)
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_promote_waitlist
AFTER UPDATE ON class_bookings
FOR EACH ROW EXECUTE FUNCTION promote_waitlist();

-- Renovação automática de assinatura
CREATE OR REPLACE FUNCTION check_subscription_renewal()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  sub RECORD;
BEGIN
  -- Buscar assinaturas ativas que vencem em 7 dias sem pagamento pendente
  FOR sub IN
    SELECT s.id, s.user_id, s.plan_id, p.price
    FROM subscriptions s
    JOIN plans p ON p.id = s.plan_id
    WHERE s.status = 'active'
      AND s.end_date IS NOT NULL
      AND s.end_date <= (CURRENT_DATE + INTERVAL '7 days')
      AND NOT EXISTS (
        SELECT 1 FROM payments pay
        WHERE pay.subscription_id = s.id
          AND pay.status = 'pending'
          AND pay.due_date > CURRENT_DATE
      )
  LOOP
    -- Criar pagamento para próximo ciclo
    INSERT INTO payments (user_id, subscription_id, amount, status, due_date)
    VALUES (sub.user_id, sub.id, sub.price, 'pending', sub.end_date::date);

    -- Extender end_date em 30 dias
    UPDATE subscriptions
    SET end_date = end_date + INTERVAL '30 days'
    WHERE id = sub.id;
  END LOOP;
END;
$$;

-- ════════════════════════════════════════════════════════════════
-- 4. CRON JOBS COMPLETOS
-- ════════════════════════════════════════════════════════════════

-- NOTA: Os cron jobs abaixo requerem as extensions pg_cron e pg_net habilitadas,
-- além de app.supabase_url e app.service_role_key configurados em:
-- ALTER DATABASE postgres SET app.supabase_url = 'https://xxx.supabase.co';
-- ALTER DATABASE postgres SET app.service_role_key = 'eyJ...';

-- Sync Control iD a cada 5 minutos
SELECT cron.schedule('controlid-sync', '*/5 * * * *',
  $$SELECT net.http_post(
    url := current_setting('app.supabase_url') || '/functions/v1/controlid-sync',
    body := '{}',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.service_role_key'),
      'Content-Type', 'application/json'
    )
  )$$
);

-- Calcular métricas diárias às 23:55
SELECT cron.schedule('daily-metrics', '55 23 * * *',
  $$SELECT net.http_post(
    url := current_setting('app.supabase_url') || '/functions/v1/calculate-metrics',
    body := '{"type": "daily"}',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.service_role_key'),
      'Content-Type', 'application/json'
    )
  )$$
);

-- Calcular métricas mensais no dia 1 às 00:30
SELECT cron.schedule('monthly-metrics', '30 0 1 * *',
  $$SELECT net.http_post(
    url := current_setting('app.supabase_url') || '/functions/v1/calculate-metrics',
    body := '{"type": "monthly"}',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.service_role_key'),
      'Content-Type', 'application/json'
    )
  )$$
);

-- Processar pagamentos em atraso às 08:00
SELECT cron.schedule('process-overdue', '0 8 * * *',
  $$SELECT net.http_post(
    url := current_setting('app.supabase_url') || '/functions/v1/process-overdue',
    body := '{}',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.service_role_key'),
      'Content-Type', 'application/json'
    )
  )$$
);

-- Métricas de usuário diárias às 23:58
SELECT cron.schedule('user-daily-metrics', '58 23 * * *',
  $$SELECT net.http_post(
    url := current_setting('app.supabase_url') || '/functions/v1/calculate-metrics',
    body := '{"type": "user-daily"}',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('app.service_role_key'),
      'Content-Type', 'application/json'
    )
  )$$
);

-- Verificar renovação de assinaturas diariamente às 07:00
SELECT cron.schedule('check-renewals', '0 7 * * *',
  $$SELECT check_subscription_renewal()$$
);

-- Limpeza de dados faciais LGPD (30 dias após cancelamento) às 02:00
SELECT cron.schedule('lgpd-face-cleanup', '0 2 * * *',
  $$DELETE FROM user_face_data
    WHERE user_id IN (
      SELECT DISTINCT s.user_id FROM subscriptions s
      WHERE s.status = 'cancelled'
        AND s.cancelled_at < NOW() - INTERVAL '30 days'
    )
    AND user_id NOT IN (
      SELECT DISTINCT s2.user_id FROM subscriptions s2
      WHERE s2.status = 'active'
    )$$
);

-- ════════════════════════════════════════════════════════════════
-- 5. ÍNDICES ADICIONAIS PARA PERFORMANCE
-- ════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_payments_status_due ON payments (status, due_date);
CREATE INDEX IF NOT EXISTS idx_payments_user_status2 ON payments (user_id, status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status_end ON subscriptions (status, end_date);
CREATE INDEX IF NOT EXISTS idx_check_ins_gym_date ON check_ins (gym_id, checked_in_at);
CREATE INDEX IF NOT EXISTS idx_events_category_type ON events (category, event_type);
CREATE INDEX IF NOT EXISTS idx_class_bookings_schedule ON class_bookings (class_schedule_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications (user_id, read_at);
CREATE INDEX IF NOT EXISTS idx_workout_sessions_user2 ON workout_sessions (user_id, started_at);
CREATE INDEX IF NOT EXISTS idx_controlid_event_log_device ON controlid_event_log (device_id, created_at);

-- ════════════════════════════════════════════════════════════════
-- FIM DA MIGRATION 00002
-- ════════════════════════════════════════════════════════════════
