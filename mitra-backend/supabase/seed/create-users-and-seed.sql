-- ============================================================================
-- MITRA Academia — Seed Completo (cria usuários Auth + dados)
-- ============================================================================
-- Execute no Supabase SQL Editor (Dashboard > SQL Editor > New Query)
-- ============================================================================

-- Extensão necessária para trigger de slug dos exercises
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;

-- ============================================================================
-- DESABILITAR TRIGGERS durante todo o seed
-- Isso impede que triggers do auth.users criem profiles automaticamente
-- ============================================================================
SET session_replication_role = 'replica';

-- ============================================================================
-- LIMPEZA COMPLETA (seguro para re-rodar)
-- ============================================================================
DELETE FROM gym_monthly_metrics;
DELETE FROM gym_daily_metrics;
DELETE FROM notification_preferences;
DELETE FROM user_workout_plans;
DELETE FROM workout_session_sets;
DELETE FROM workout_sessions;
DELETE FROM workout_template_exercises;
DELETE FROM class_bookings;
DELETE FROM class_schedules;
DELETE FROM class_types;
DELETE FROM controlid_event_log;
DELETE FROM controlid_devices;
DELETE FROM check_ins;
DELETE FROM payments;
DELETE FROM subscription_changes;
DELETE FROM subscriptions;
DELETE FROM physical_assessments;
DELETE FROM user_face_data;
DELETE FROM user_daily_metrics;
DELETE FROM events;
DELETE FROM equipment;
DELETE FROM exercises;
DELETE FROM workout_templates;
DELETE FROM plans;
DELETE FROM notifications;
DELETE FROM profiles;
DELETE FROM gyms;
DELETE FROM organizations;

-- Limpar auth users do seed
DELETE FROM auth.identities WHERE user_id IN (
  SELECT id FROM auth.users WHERE email IN (
    'admin@mitra.com.br', 'gerente@mitra.com.br', 'recepcao@mitra.com.br',
    'instrutor@mitra.com.br', 'joao@email.com', 'maria@email.com',
    'pedro@email.com', 'ana@email.com', 'lucas@email.com', 'carla@email.com'
  )
);
DELETE FROM auth.users WHERE email IN (
  'admin@mitra.com.br', 'gerente@mitra.com.br', 'recepcao@mitra.com.br',
  'instrutor@mitra.com.br', 'joao@email.com', 'maria@email.com',
  'pedro@email.com', 'ana@email.com', 'lucas@email.com', 'carla@email.com'
);

-- ============================================================================
-- Função auxiliar para criar usuário auth (sem trigger = sem profile automático)
-- ============================================================================
CREATE OR REPLACE FUNCTION _seed_create_user(
  p_email text,
  p_password text DEFAULT 'Mitra@2026'
) RETURNS uuid AS $$
DECLARE
  v_user_id uuid;
  v_encrypted_pw text;
BEGIN
  SELECT id INTO v_user_id FROM auth.users WHERE email = p_email;
  IF v_user_id IS NOT NULL THEN
    RETURN v_user_id;
  END IF;

  v_user_id := gen_random_uuid();
  v_encrypted_pw := crypt(p_password, gen_salt('bf'));

  INSERT INTO auth.users (
    instance_id, id, aud, role, email,
    encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id, 'authenticated', 'authenticated', p_email,
    v_encrypted_pw, now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(), now(),
    '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(), v_user_id, p_email,
    jsonb_build_object('sub', v_user_id::text, 'email', p_email, 'email_verified', true),
    'email', now(), now(), now()
  );

  RETURN v_user_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- SEED PRINCIPAL
-- ============================================================================
DO $$
DECLARE
  v_org_id uuid;
  v_gym1_id uuid;
  v_gym2_id uuid;
  v_plan_basic_id uuid;
  v_plan_plus_id uuid;
  v_plan_total_id uuid;
  v_admin_id uuid;
  v_manager_id uuid;
  v_receptionist_id uuid;
  v_instructor_id uuid;
  v_student1_id uuid;
  v_student2_id uuid;
  v_student3_id uuid;
  v_student4_id uuid;
  v_student5_id uuid;
  v_student6_id uuid;
  v_template1_id uuid;
  v_template2_id uuid;
  v_template3_id uuid;
  v_i int;
BEGIN

-- 1. Criar usuários Auth (triggers desabilitados = sem profile automático)
v_admin_id       := _seed_create_user('admin@mitra.com.br');
v_manager_id     := _seed_create_user('gerente@mitra.com.br');
v_receptionist_id:= _seed_create_user('recepcao@mitra.com.br');
v_instructor_id  := _seed_create_user('instrutor@mitra.com.br');
v_student1_id    := _seed_create_user('joao@email.com');
v_student2_id    := _seed_create_user('maria@email.com');
v_student3_id    := _seed_create_user('pedro@email.com');
v_student4_id    := _seed_create_user('ana@email.com');
v_student5_id    := _seed_create_user('lucas@email.com');
v_student6_id    := _seed_create_user('carla@email.com');

-- 2. Organização
INSERT INTO organizations (name, slug, cnpj, settings, branding)
VALUES (
  'MITRA Academia', 'mitra-academia', '12.345.678/0001-99',
  '{"timezone": "America/Sao_Paulo", "locale": "pt-BR"}',
  '{"primary_color": "#00C896", "logo_url": null}'
) RETURNING id INTO v_org_id;

-- 3. Academias
INSERT INTO gyms (organization_id, name, slug, address, city, state, phone, capacity, current_occupancy, controlid_status)
VALUES (v_org_id, 'MITRA Centro', 'mitra-centro', 'Rua da Assembleia, 100 - Centro', 'Rio de Janeiro', 'RJ', '(21) 99999-1001', 80, 12, 'online')
RETURNING id INTO v_gym1_id;

INSERT INTO gyms (organization_id, name, slug, address, city, state, phone, capacity, current_occupancy, controlid_status)
VALUES (v_org_id, 'MITRA Zona Sul', 'mitra-zona-sul', 'Rua Visconde de Pirajá, 550 - Ipanema', 'Rio de Janeiro', 'RJ', '(21) 99999-1002', 60, 8, 'online')
RETURNING id INTO v_gym2_id;

-- 4. Planos
INSERT INTO plans (organization_id, name, slug, price, multi_gym_access, special_classes, description, features)
VALUES (v_org_id, 'Básico', 'basico', 89.90, false, false, 'Acesso a uma unidade', '["Musculação", "Cardio", "Vestiário"]'::jsonb)
RETURNING id INTO v_plan_basic_id;

INSERT INTO plans (organization_id, name, slug, price, multi_gym_access, special_classes, description, features)
VALUES (v_org_id, 'Plus', 'plus', 149.90, false, true, 'Acesso integral + aulas', '["Musculação", "Cardio", "Aulas Coletivas", "Avaliação Física"]'::jsonb)
RETURNING id INTO v_plan_plus_id;

INSERT INTO plans (organization_id, name, slug, price, multi_gym_access, special_classes, description, features)
VALUES (v_org_id, 'Total', 'total', 199.90, true, true, 'Acesso ilimitado', '["Todas as Unidades", "Musculação", "Cardio", "Aulas", "Personal"]'::jsonb)
RETURNING id INTO v_plan_total_id;

-- 5. Profiles
INSERT INTO profiles (id, organization_id, role, full_name, cpf, phone, face_enrolled, total_checkins, current_streak) VALUES
  (v_admin_id, v_org_id, 'owner', 'Erick Russo', '111.111.111-11', '(21) 99999-0001', false, 0, 0),
  (v_manager_id, v_org_id, 'manager', 'Carlos Silva', '222.222.222-22', '(21) 99999-0002', true, 45, 5),
  (v_receptionist_id, v_org_id, 'receptionist', 'Fernanda Costa', '333.333.333-33', '(21) 99999-0003', true, 0, 0),
  (v_instructor_id, v_org_id, 'instructor', 'Rafael Almeida', '444.444.444-44', '(21) 99999-0004', true, 120, 15)
ON CONFLICT (id) DO UPDATE SET
  organization_id = EXCLUDED.organization_id, role = EXCLUDED.role,
  full_name = EXCLUDED.full_name, cpf = EXCLUDED.cpf, phone = EXCLUDED.phone,
  face_enrolled = EXCLUDED.face_enrolled, total_checkins = EXCLUDED.total_checkins,
  current_streak = EXCLUDED.current_streak;

INSERT INTO profiles (id, organization_id, role, full_name, cpf, phone, face_enrolled, total_checkins, current_streak, last_checkin_at) VALUES
  (v_student1_id, v_org_id, 'student', 'João Santos', '555.555.555-55', '(21) 98888-0001', true, 87, 12, now() - interval '1 day'),
  (v_student2_id, v_org_id, 'student', 'Maria Oliveira', '666.666.666-66', '(21) 98888-0002', true, 156, 23, now() - interval '2 hours'),
  (v_student3_id, v_org_id, 'student', 'Pedro Ferreira', '777.777.777-77', '(21) 98888-0003', true, 45, 3, now() - interval '3 days'),
  (v_student4_id, v_org_id, 'student', 'Ana Rodrigues', '888.888.888-88', '(21) 98888-0004', false, 12, 0, now() - interval '15 days'),
  (v_student5_id, v_org_id, 'student', 'Lucas Mendes', '999.999.999-99', '(21) 98888-0005', true, 200, 30, now()),
  (v_student6_id, v_org_id, 'student', 'Carla Barbosa', '101.010.101-01', '(21) 98888-0006', false, 8, 1, now() - interval '5 days')
ON CONFLICT (id) DO UPDATE SET
  organization_id = EXCLUDED.organization_id, role = EXCLUDED.role,
  full_name = EXCLUDED.full_name, cpf = EXCLUDED.cpf, phone = EXCLUDED.phone,
  face_enrolled = EXCLUDED.face_enrolled, total_checkins = EXCLUDED.total_checkins,
  current_streak = EXCLUDED.current_streak, last_checkin_at = EXCLUDED.last_checkin_at;

-- 6. Subscriptions
INSERT INTO subscriptions (user_id, plan_id, home_gym_id, status, start_date) VALUES
  (v_student1_id, v_plan_plus_id, v_gym1_id, 'active', CURRENT_DATE - 120),
  (v_student2_id, v_plan_total_id, v_gym1_id, 'active', CURRENT_DATE - 240),
  (v_student3_id, v_plan_basic_id, v_gym2_id, 'active', CURRENT_DATE - 60),
  (v_student4_id, v_plan_basic_id, v_gym1_id, 'paused', CURRENT_DATE - 180),
  (v_student5_id, v_plan_total_id, v_gym2_id, 'active', CURRENT_DATE - 365),
  (v_student6_id, v_plan_plus_id, v_gym2_id, 'active', CURRENT_DATE - 30);

-- 7. Payments
INSERT INTO payments (user_id, amount, status, method, due_date, paid_at) VALUES
  (v_student1_id, 149.90, 'confirmed', 'pix', CURRENT_DATE - 60, CURRENT_DATE - 60),
  (v_student1_id, 149.90, 'confirmed', 'pix', CURRENT_DATE - 30, CURRENT_DATE - 29),
  (v_student1_id, 149.90, 'pending', null, CURRENT_DATE + 2, null),
  (v_student2_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE - 60, CURRENT_DATE - 60),
  (v_student2_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE - 30, CURRENT_DATE - 30),
  (v_student2_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE - 1, CURRENT_DATE - 1),
  (v_student3_id, 89.90, 'confirmed', 'boleto', CURRENT_DATE - 30, CURRENT_DATE - 25),
  (v_student3_id, 89.90, 'overdue', null, CURRENT_DATE - 5, null),
  (v_student4_id, 89.90, 'confirmed', 'pix', CURRENT_DATE - 90, CURRENT_DATE - 90),
  (v_student4_id, 89.90, 'overdue', null, CURRENT_DATE - 60, null),
  (v_student5_id, 199.90, 'confirmed', 'pix', CURRENT_DATE - 60, CURRENT_DATE - 60),
  (v_student5_id, 199.90, 'confirmed', 'pix', CURRENT_DATE - 30, CURRENT_DATE - 30),
  (v_student5_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE, CURRENT_DATE),
  (v_student6_id, 149.90, 'confirmed', 'boleto', CURRENT_DATE - 5, CURRENT_DATE - 3),
  (v_student6_id, 149.90, 'pending', null, CURRENT_DATE + 25, null);

-- 8. Exercícios
INSERT INTO exercises (name, muscle_group, equipment, difficulty, is_compound, exercise_type, instructions) VALUES
  ('Supino Reto com Barra', 'Peito', 'Barra', 'intermediate', true, 'compound', 'Deite no banco reto, desça a barra até o peito e empurre.'),
  ('Supino Inclinado com Halteres', 'Peito', 'Halteres', 'intermediate', true, 'compound', 'Banco a 30-45, empurre halteres para cima.'),
  ('Crucifixo com Halteres', 'Peito', 'Halteres', 'beginner', false, 'isolation', 'Braços abertos com halteres, feche em arco.'),
  ('Desenvolvimento Militar', 'Ombro', 'Barra', 'intermediate', true, 'compound', 'Barra na frente dos ombros, empurre acima da cabeça.'),
  ('Elevacao Lateral', 'Ombro', 'Halteres', 'beginner', false, 'isolation', 'Eleve os braços lateralmente até altura dos ombros.'),
  ('Puxada Frontal', 'Costas', 'Polia', 'beginner', true, 'compound', 'Puxe a barra até o peito com pegada aberta.'),
  ('Remada Curvada', 'Costas', 'Barra', 'intermediate', true, 'compound', 'Inclinado, puxe a barra em direção ao abdômen.'),
  ('Remada Unilateral', 'Costas', 'Halteres', 'beginner', true, 'compound', 'Apoiado no banco, puxe o halter com uma mão.'),
  ('Rosca Direta', 'Biceps', 'Barra', 'beginner', false, 'isolation', 'Em pé, flexione os cotovelos com a barra.'),
  ('Rosca Alternada', 'Biceps', 'Halteres', 'beginner', false, 'isolation', 'Em pé, alterne a flexão dos halteres.'),
  ('Triceps Pulley', 'Triceps', 'Polia', 'beginner', false, 'isolation', 'Empurre a barra para baixo estendendo os cotovelos.'),
  ('Triceps Testa', 'Triceps', 'Barra EZ', 'intermediate', false, 'isolation', 'Deitado, flexione cotovelos com barra EZ.'),
  ('Agachamento Livre', 'Quadriceps', 'Barra', 'advanced', true, 'compound', 'Barra nas costas, agache até coxas paralelas.'),
  ('Leg Press 45', 'Quadriceps', 'Maquina', 'beginner', true, 'compound', 'Empurre a plataforma com os pés.'),
  ('Cadeira Extensora', 'Quadriceps', 'Maquina', 'beginner', false, 'isolation', 'Estenda as pernas contra a resistência.'),
  ('Mesa Flexora', 'Posterior', 'Maquina', 'beginner', false, 'isolation', 'Deitado, flexione as pernas.'),
  ('Stiff', 'Posterior', 'Barra', 'intermediate', true, 'compound', 'Desça a barra com pernas semi-estendidas.'),
  ('Panturrilha em Pe', 'Panturrilha', 'Maquina', 'beginner', false, 'isolation', 'Eleve os calcanhares na máquina.'),
  ('Abdominal Crunch', 'Abdomen', 'Peso Corporal', 'beginner', false, 'isolation', 'Flexione o tronco elevando ombros do chão.'),
  ('Prancha Frontal', 'Core', 'Peso Corporal', 'beginner', false, 'isolation', 'Apoiado nos antebraços, mantenha corpo reto.')
ON CONFLICT DO NOTHING;

-- 9. Workout Templates
INSERT INTO workout_templates (organization_id, name, category, difficulty, description, estimated_duration, created_by)
VALUES (v_org_id, 'Treino A - Peito e Triceps', 'musculacao', 'intermediate', 'Foco em peito e triceps', 50, v_instructor_id)
RETURNING id INTO v_template1_id;

INSERT INTO workout_template_exercises (template_id, exercise_id, order_index, sets, reps, rest_seconds) VALUES
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Supino Reto com Barra' LIMIT 1), 1, 4, '10', 90),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Supino Inclinado com Halteres' LIMIT 1), 2, 3, '12', 60),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Crucifixo com Halteres' LIMIT 1), 3, 3, '15', 60),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Triceps Pulley' LIMIT 1), 4, 3, '12', 60),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Triceps Testa' LIMIT 1), 5, 3, '10', 60);

INSERT INTO workout_templates (organization_id, name, category, difficulty, description, estimated_duration, created_by)
VALUES (v_org_id, 'Treino B - Costas e Biceps', 'musculacao', 'intermediate', 'Foco em dorsais e biceps', 50, v_instructor_id)
RETURNING id INTO v_template2_id;

INSERT INTO workout_template_exercises (template_id, exercise_id, order_index, sets, reps, rest_seconds) VALUES
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Puxada Frontal' LIMIT 1), 1, 4, '10', 90),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Remada Curvada' LIMIT 1), 2, 4, '10', 90),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Remada Unilateral' LIMIT 1), 3, 3, '12', 60),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Rosca Direta' LIMIT 1), 4, 3, '12', 60),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Rosca Alternada' LIMIT 1), 5, 3, '10', 60);

INSERT INTO workout_templates (organization_id, name, category, difficulty, description, estimated_duration, created_by)
VALUES (v_org_id, 'Treino C - Pernas e Abdomen', 'musculacao', 'advanced', 'Dia de pernas completo', 60, v_instructor_id)
RETURNING id INTO v_template3_id;

INSERT INTO workout_template_exercises (template_id, exercise_id, order_index, sets, reps, rest_seconds) VALUES
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Agachamento Livre' LIMIT 1), 1, 4, '8', 120),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Leg Press 45' LIMIT 1), 2, 4, '12', 90),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Cadeira Extensora' LIMIT 1), 3, 3, '15', 60),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Mesa Flexora' LIMIT 1), 4, 3, '15', 60),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Stiff' LIMIT 1), 5, 3, '12', 90),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Panturrilha em Pe' LIMIT 1), 6, 4, '20', 45),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Abdominal Crunch' LIMIT 1), 7, 3, '20', 45),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Prancha Frontal' LIMIT 1), 8, 3, '45s', 45);

-- 10. Assign workout plans
INSERT INTO user_workout_plans (user_id, template_id, assigned_by, start_date, is_active) VALUES
  (v_student1_id, v_template1_id, v_instructor_id, CURRENT_DATE - 30, true),
  (v_student1_id, v_template2_id, v_instructor_id, CURRENT_DATE - 30, true),
  (v_student2_id, v_template1_id, v_instructor_id, CURRENT_DATE - 60, true),
  (v_student2_id, v_template2_id, v_instructor_id, CURRENT_DATE - 60, true),
  (v_student2_id, v_template3_id, v_instructor_id, CURRENT_DATE - 60, true),
  (v_student3_id, v_template3_id, v_instructor_id, CURRENT_DATE - 14, true),
  (v_student5_id, v_template1_id, v_instructor_id, CURRENT_DATE - 90, true),
  (v_student5_id, v_template2_id, v_instructor_id, CURRENT_DATE - 90, true),
  (v_student5_id, v_template3_id, v_instructor_id, CURRENT_DATE - 90, true);

-- 11. Check-ins (30 dias)
FOR v_i IN 0..29 LOOP
  IF mod(v_i, 2) = 0 AND mod(v_i, 7) <> 6 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student1_id, v_gym1_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '7 hours' + (random() * interval '2 hours'),
      (CURRENT_DATE - v_i) + interval '8 hours' + (random() * interval '1 hour'),
      45 + floor(random() * 30)::int);
  END IF;
  IF mod(v_i, 7) <> 0 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student2_id, v_gym1_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '17 hours' + (random() * interval '2 hours'),
      (CURRENT_DATE - v_i) + interval '18 hours' + (random() * interval '1 hour'),
      50 + floor(random() * 25)::int);
  END IF;
  IF mod(v_i, 7) IN (1, 3, 5) THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student3_id, v_gym2_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '10 hours' + (random() * interval '1 hour'),
      (CURRENT_DATE - v_i) + interval '11 hours' + (random() * interval '30 minutes'),
      40 + floor(random() * 20)::int);
  END IF;
  IF mod(v_i, 7) <> 0 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student5_id,
      CASE WHEN mod(v_i, 2) = 0 THEN v_gym1_id ELSE v_gym2_id END,
      'facial_controlid',
      (CURRENT_DATE - v_i) + interval '6 hours' + (random() * interval '1 hour'),
      (CURRENT_DATE - v_i) + interval '7 hours' + (random() * interval '1 hour'),
      55 + floor(random() * 30)::int);
  END IF;
  IF mod(v_i, 7) IN (2, 4) AND v_i < 20 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student6_id, v_gym2_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '12 hours' + (random() * interval '2 hours'),
      (CURRENT_DATE - v_i) + interval '13 hours',
      30 + floor(random() * 15)::int);
  END IF;
END LOOP;

-- 12. Control iD Devices
INSERT INTO controlid_devices (gym_id, device_ip, device_id, device_model, serial_number, firmware_version, status, users_count, faces_count, last_heartbeat, webhook_configured) VALUES
  (v_gym1_id, '192.168.1.100', 'CID-001', 'iDFace', 'SN-2024-001', '6.8.0.0', 'online', 85, 78, now() - interval '2 minutes', true),
  (v_gym2_id, '192.168.2.100', 'CID-002', 'iDFace', 'SN-2024-002', '6.8.0.0', 'online', 52, 45, now() - interval '5 minutes', true);

-- 13. Notification Preferences
INSERT INTO notification_preferences (user_id, push_enabled, email_enabled) VALUES
  (v_student1_id, true, true), (v_student2_id, true, true),
  (v_student3_id, true, false), (v_student4_id, false, true),
  (v_student5_id, true, true), (v_student6_id, true, true)
ON CONFLICT (user_id) DO NOTHING;

-- 14. Class Types
INSERT INTO class_types (organization_id, name, description, duration_minutes, max_capacity, color) VALUES
  (v_org_id, 'Spinning', 'Ciclismo indoor', 45, 25, '#E74C3C'),
  (v_org_id, 'Yoga', 'Flexibilidade e respiracao', 60, 15, '#9B59B6'),
  (v_org_id, 'Funcional', 'Treinamento funcional', 45, 20, '#F39C12'),
  (v_org_id, 'HIIT', 'Intervalado alta intensidade', 30, 20, '#E67E22');

-- 15. Gym Daily Metrics (30 dias)
FOR v_i IN 0..29 LOOP
  INSERT INTO gym_daily_metrics (gym_id, date, total_checkins, unique_visitors, peak_hour, peak_occupancy, avg_occupancy_pct, avg_duration_minutes, revenue) VALUES
    (v_gym1_id, CURRENT_DATE - v_i,
     20 + floor(random() * 25)::int, 15 + floor(random() * 18)::int,
     CASE WHEN random() > 0.5 THEN 18 ELSE 7 END, 30 + floor(random() * 25)::int,
     25 + random() * 35, 45 + random() * 20, 1200 + random() * 800),
    (v_gym2_id, CURRENT_DATE - v_i,
     15 + floor(random() * 18)::int, 12 + floor(random() * 12)::int,
     CASE WHEN random() > 0.5 THEN 19 ELSE 8 END, 20 + floor(random() * 18)::int,
     20 + random() * 30, 40 + random() * 20, 800 + random() * 600);
END LOOP;

-- 16. Gym Monthly Metrics (6 meses)
FOR v_i IN 0..5 LOOP
  INSERT INTO gym_monthly_metrics (gym_id, year, month, total_checkins, unique_visitors, new_members, cancelled_members, churn_rate, mrr, revenue) VALUES
    (v_gym1_id,
     EXTRACT(YEAR FROM CURRENT_DATE - (v_i * 30))::int,
     EXTRACT(MONTH FROM CURRENT_DATE - (v_i * 30))::int,
     600 + floor(random() * 200)::int, 120 + floor(random() * 40)::int,
     8 + floor(random() * 10)::int, 2 + floor(random() * 4)::int,
     2 + random() * 3, 12000 + random() * 4000, 14000 + random() * 5000),
    (v_gym2_id,
     EXTRACT(YEAR FROM CURRENT_DATE - (v_i * 30))::int,
     EXTRACT(MONTH FROM CURRENT_DATE - (v_i * 30))::int,
     400 + floor(random() * 150)::int, 80 + floor(random() * 30)::int,
     5 + floor(random() * 8)::int, 1 + floor(random() * 3)::int,
     2 + random() * 3, 8000 + random() * 3000, 9500 + random() * 4000);
END LOOP;

RAISE NOTICE '============================================';
RAISE NOTICE 'SEED COMPLETO!';
RAISE NOTICE '============================================';
RAISE NOTICE 'Logins disponiveis (senha: Mitra@2026):';
RAISE NOTICE '  Admin:    admin@mitra.com.br';
RAISE NOTICE '  Gerente:  gerente@mitra.com.br';
RAISE NOTICE '  Aluno:    joao@email.com';
RAISE NOTICE '============================================';

END $$;

-- ============================================================================
-- REABILITAR TRIGGERS (importantíssimo!)
-- ============================================================================
SET session_replication_role = 'origin';

-- Limpar função auxiliar
DROP FUNCTION IF EXISTS _seed_create_user;
