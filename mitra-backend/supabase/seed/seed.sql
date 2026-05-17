-- ============================================================================
-- MITRA Academia — Seed Data (v2 — Dados de Teste Completos)
-- ============================================================================
-- Execute no Supabase SQL Editor (Dashboard > SQL Editor > New Query)
--
-- PASSO 1: Crie os usuários no Auth (Authentication > Users > Add User):
--   1. admin@mitra.com.br     / Mitra@2026  (depois rode o seed)
--   2. gerente@mitra.com.br   / Mitra@2026
--   3. recepcao@mitra.com.br  / Mitra@2026
--   4. instrutor@mitra.com.br / Mitra@2026
--   5. joao@email.com         / Mitra@2026
--   6. maria@email.com        / Mitra@2026
--   7. pedro@email.com        / Mitra@2026
--   8. ana@email.com          / Mitra@2026
--   9. lucas@email.com        / Mitra@2026
--  10. carla@email.com        / Mitra@2026
--
-- PASSO 2: Copie os UUIDs gerados e substitua nas variáveis abaixo.
-- PASSO 3: Rode este SQL inteiro no SQL Editor.
-- ============================================================================

DO $$
DECLARE
  v_org_id uuid;
  v_gym1_id uuid;
  v_gym2_id uuid;
  v_plan_basic_id uuid;
  v_plan_plus_id uuid;
  v_plan_total_id uuid;

  -- ⚠️ SUBSTITUA pelos UUIDs reais do Supabase Auth:
  v_admin_id uuid       := '00000000-0000-0000-0000-000000000001';
  v_manager_id uuid     := '00000000-0000-0000-0000-000000000002';
  v_receptionist_id uuid:= '00000000-0000-0000-0000-000000000003';
  v_instructor_id uuid  := '00000000-0000-0000-0000-000000000004';
  v_student1_id uuid    := '00000000-0000-0000-0000-000000000005';
  v_student2_id uuid    := '00000000-0000-0000-0000-000000000006';
  v_student3_id uuid    := '00000000-0000-0000-0000-000000000007';
  v_student4_id uuid    := '00000000-0000-0000-0000-000000000008';
  v_student5_id uuid    := '00000000-0000-0000-0000-000000000009';
  v_student6_id uuid    := '00000000-0000-0000-0000-000000000010';

  v_template1_id uuid;
  v_template2_id uuid;
  v_template3_id uuid;
  v_i int;
BEGIN

-- ============================================================================
-- 1. Organização
-- ============================================================================
INSERT INTO organizations (name, slug, cnpj, settings, branding)
VALUES (
  'MITRA Academia', 'mitra-academia', '12.345.678/0001-99',
  '{"timezone": "America/Sao_Paulo", "locale": "pt-BR"}',
  '{"primary_color": "#00C896", "logo_url": null}'
) RETURNING id INTO v_org_id;

-- ============================================================================
-- 2. Academias
-- ============================================================================
INSERT INTO gyms (organization_id, name, slug, address, city, state, phone, capacity, current_occupancy, controlid_status)
VALUES (v_org_id, 'MITRA Centro', 'mitra-centro', 'Rua da Assembleia, 100 - Centro', 'Rio de Janeiro', 'RJ', '(21) 99999-1001', 80, 12, 'online')
RETURNING id INTO v_gym1_id;

INSERT INTO gyms (organization_id, name, slug, address, city, state, phone, capacity, current_occupancy, controlid_status)
VALUES (v_org_id, 'MITRA Zona Sul', 'mitra-zona-sul', 'Rua Visconde de Pirajá, 550 - Ipanema', 'Rio de Janeiro', 'RJ', '(21) 99999-1002', 60, 8, 'online')
RETURNING id INTO v_gym2_id;

-- ============================================================================
-- 3. Planos
-- ============================================================================
INSERT INTO plans (organization_id, name, slug, price, multi_gym_access, special_classes, description, features)
VALUES (v_org_id, 'Básico', 'basico', 89.90, false, false, 'Acesso a uma unidade em horários selecionados', '["Musculação", "Cardio", "Vestiário"]'::jsonb)
RETURNING id INTO v_plan_basic_id;

INSERT INTO plans (organization_id, name, slug, price, multi_gym_access, special_classes, description, features)
VALUES (v_org_id, 'Plus', 'plus', 149.90, false, true, 'Acesso integral + aulas coletivas', '["Musculação", "Cardio", "Aulas Coletivas", "Avaliação Física"]'::jsonb)
RETURNING id INTO v_plan_plus_id;

INSERT INTO plans (organization_id, name, slug, price, multi_gym_access, special_classes, description, features)
VALUES (v_org_id, 'Total', 'total', 199.90, true, true, 'Acesso ilimitado a todas as unidades', '["Todas as Unidades", "Musculação", "Cardio", "Aulas Coletivas", "Personal Trainer"]'::jsonb)
RETURNING id INTO v_plan_total_id;

-- ============================================================================
-- 4. Profiles
-- ============================================================================
INSERT INTO profiles (id, organization_id, role, full_name, cpf, phone, face_enrolled, total_checkins, current_streak) VALUES
  (v_admin_id, v_org_id, 'owner', 'Erick Russo', '111.111.111-11', '(21) 99999-0001', false, 0, 0),
  (v_manager_id, v_org_id, 'manager', 'Carlos Silva', '222.222.222-22', '(21) 99999-0002', true, 45, 5),
  (v_receptionist_id, v_org_id, 'receptionist', 'Fernanda Costa', '333.333.333-33', '(21) 99999-0003', true, 0, 0),
  (v_instructor_id, v_org_id, 'instructor', 'Rafael Almeida', '444.444.444-44', '(21) 99999-0004', true, 120, 15);

INSERT INTO profiles (id, organization_id, role, full_name, cpf, phone, face_enrolled, total_checkins, current_streak, last_checkin_at) VALUES
  (v_student1_id, v_org_id, 'student', 'João Santos', '555.555.555-55', '(21) 98888-0001', true, 87, 12, now() - interval '1 day'),
  (v_student2_id, v_org_id, 'student', 'Maria Oliveira', '666.666.666-66', '(21) 98888-0002', true, 156, 23, now() - interval '2 hours'),
  (v_student3_id, v_org_id, 'student', 'Pedro Ferreira', '777.777.777-77', '(21) 98888-0003', true, 45, 3, now() - interval '3 days'),
  (v_student4_id, v_org_id, 'student', 'Ana Rodrigues', '888.888.888-88', '(21) 98888-0004', false, 12, 0, now() - interval '15 days'),
  (v_student5_id, v_org_id, 'student', 'Lucas Mendes', '999.999.999-99', '(21) 98888-0005', true, 200, 30, now()),
  (v_student6_id, v_org_id, 'student', 'Carla Barbosa', '101.010.101-01', '(21) 98888-0006', false, 8, 1, now() - interval '5 days');

-- ============================================================================
-- 5. Subscriptions
-- ============================================================================
INSERT INTO subscriptions (user_id, plan_id, home_gym_id, status, start_date) VALUES
  (v_student1_id, v_plan_plus_id, v_gym1_id, 'active', CURRENT_DATE - 120),
  (v_student2_id, v_plan_total_id, v_gym1_id, 'active', CURRENT_DATE - 240),
  (v_student3_id, v_plan_basic_id, v_gym2_id, 'active', CURRENT_DATE - 60),
  (v_student4_id, v_plan_basic_id, v_gym1_id, 'paused', CURRENT_DATE - 180),
  (v_student5_id, v_plan_total_id, v_gym2_id, 'active', CURRENT_DATE - 365),
  (v_student6_id, v_plan_plus_id, v_gym2_id, 'active', CURRENT_DATE - 30);

-- ============================================================================
-- 6. Payments (últimos 3 meses)
-- ============================================================================
INSERT INTO payments (user_id, amount, status, method, due_date, paid_at) VALUES
  -- Student 1 (Plus R$149.90)
  (v_student1_id, 149.90, 'confirmed', 'pix', CURRENT_DATE - 60, CURRENT_DATE - 60),
  (v_student1_id, 149.90, 'confirmed', 'pix', CURRENT_DATE - 30, CURRENT_DATE - 29),
  (v_student1_id, 149.90, 'pending', null, CURRENT_DATE + 2, null),
  -- Student 2 (Total R$199.90)
  (v_student2_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE - 60, CURRENT_DATE - 60),
  (v_student2_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE - 30, CURRENT_DATE - 30),
  (v_student2_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE - 1, CURRENT_DATE - 1),
  -- Student 3 (Básico R$89.90)
  (v_student3_id, 89.90, 'confirmed', 'boleto', CURRENT_DATE - 30, CURRENT_DATE - 25),
  (v_student3_id, 89.90, 'overdue', null, CURRENT_DATE - 5, null),
  -- Student 4 (Paused, overdue)
  (v_student4_id, 89.90, 'confirmed', 'pix', CURRENT_DATE - 90, CURRENT_DATE - 90),
  (v_student4_id, 89.90, 'overdue', null, CURRENT_DATE - 60, null),
  -- Student 5 (Total R$199.90)
  (v_student5_id, 199.90, 'confirmed', 'pix', CURRENT_DATE - 60, CURRENT_DATE - 60),
  (v_student5_id, 199.90, 'confirmed', 'pix', CURRENT_DATE - 30, CURRENT_DATE - 30),
  (v_student5_id, 199.90, 'confirmed', 'credit_card', CURRENT_DATE, CURRENT_DATE),
  -- Student 6 (Plus R$149.90)
  (v_student6_id, 149.90, 'confirmed', 'boleto', CURRENT_DATE - 5, CURRENT_DATE - 3),
  (v_student6_id, 149.90, 'pending', null, CURRENT_DATE + 25, null);

-- ============================================================================
-- 7. Exercícios (20 exercícios)
-- ============================================================================
INSERT INTO exercises (name, muscle_group, equipment, difficulty, is_compound, exercise_type, instructions) VALUES
  ('Supino Reto com Barra', 'Peito', 'Barra', 'intermediate', true, 'compound', 'Deite no banco reto, desça a barra até o peito e empurre.'),
  ('Supino Inclinado com Halteres', 'Peito', 'Halteres', 'intermediate', true, 'compound', 'Banco a 30-45°, halteres na altura do peito, empurre para cima.'),
  ('Crucifixo com Halteres', 'Peito', 'Halteres', 'beginner', false, 'isolation', 'Braços abertos com halteres, feche em arco.'),
  ('Desenvolvimento Militar', 'Ombro', 'Barra', 'intermediate', true, 'compound', 'Barra na frente dos ombros, empurre acima da cabeça.'),
  ('Elevação Lateral', 'Ombro', 'Halteres', 'beginner', false, 'isolation', 'Eleve os braços lateralmente até a altura dos ombros.'),
  ('Puxada Frontal', 'Costas', 'Polia', 'beginner', true, 'compound', 'Puxe a barra até o peito com pegada aberta.'),
  ('Remada Curvada', 'Costas', 'Barra', 'intermediate', true, 'compound', 'Inclinado, puxe a barra em direção ao abdômen.'),
  ('Remada Unilateral', 'Costas', 'Halteres', 'beginner', true, 'compound', 'Apoiado no banco, puxe o halter com uma mão.'),
  ('Rosca Direta', 'Bíceps', 'Barra', 'beginner', false, 'isolation', 'Em pé, flexione os cotovelos com a barra.'),
  ('Rosca Alternada', 'Bíceps', 'Halteres', 'beginner', false, 'isolation', 'Em pé, alterne a flexão dos halteres.'),
  ('Tríceps Pulley', 'Tríceps', 'Polia', 'beginner', false, 'isolation', 'Empurre a barra para baixo estendendo os cotovelos.'),
  ('Tríceps Testa', 'Tríceps', 'Barra EZ', 'intermediate', false, 'isolation', 'Deitado, flexione os cotovelos com barra EZ acima da cabeça.'),
  ('Agachamento Livre', 'Quadríceps', 'Barra', 'advanced', true, 'compound', 'Barra nas costas, agache até coxas paralelas ao chão.'),
  ('Leg Press 45°', 'Quadríceps', 'Máquina', 'beginner', true, 'compound', 'Empurre a plataforma com os pés.'),
  ('Cadeira Extensora', 'Quadríceps', 'Máquina', 'beginner', false, 'isolation', 'Estenda as pernas contra a resistência.'),
  ('Mesa Flexora', 'Posterior', 'Máquina', 'beginner', false, 'isolation', 'Deitado, flexione as pernas.'),
  ('Stiff', 'Posterior', 'Barra', 'intermediate', true, 'compound', 'Desça a barra com pernas semi-estendidas.'),
  ('Panturrilha em Pé', 'Panturrilha', 'Máquina', 'beginner', false, 'isolation', 'Eleve os calcanhares na máquina.'),
  ('Abdominal Crunch', 'Abdômen', 'Peso Corporal', 'beginner', false, 'isolation', 'Flexione o tronco elevando ombros do chão.'),
  ('Prancha Frontal', 'Core', 'Peso Corporal', 'beginner', false, 'isolation', 'Apoiado nos antebraços, mantenha corpo reto.');

-- ============================================================================
-- 8. Workout Templates
-- ============================================================================
INSERT INTO workout_templates (organization_id, name, category, difficulty, description, estimated_duration, created_by)
VALUES (v_org_id, 'Treino A — Peito e Tríceps', 'musculação', 'intermediate', 'Foco em peito e tríceps', 50, v_instructor_id)
RETURNING id INTO v_template1_id;

INSERT INTO workout_template_exercises (template_id, exercise_id, order_index, sets, reps, rest_seconds) VALUES
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Supino Reto com Barra'), 1, 4, '10', 90),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Supino Inclinado com Halteres'), 2, 3, '12', 60),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Crucifixo com Halteres'), 3, 3, '15', 60),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Tríceps Pulley'), 4, 3, '12', 60),
  (v_template1_id, (SELECT id FROM exercises WHERE name = 'Tríceps Testa'), 5, 3, '10', 60);

INSERT INTO workout_templates (organization_id, name, category, difficulty, description, estimated_duration, created_by)
VALUES (v_org_id, 'Treino B — Costas e Bíceps', 'musculação', 'intermediate', 'Foco em dorsais e bíceps', 50, v_instructor_id)
RETURNING id INTO v_template2_id;

INSERT INTO workout_template_exercises (template_id, exercise_id, order_index, sets, reps, rest_seconds) VALUES
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Puxada Frontal'), 1, 4, '10', 90),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Remada Curvada'), 2, 4, '10', 90),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Remada Unilateral'), 3, 3, '12', 60),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Rosca Direta'), 4, 3, '12', 60),
  (v_template2_id, (SELECT id FROM exercises WHERE name = 'Rosca Alternada'), 5, 3, '10', 60);

INSERT INTO workout_templates (organization_id, name, category, difficulty, description, estimated_duration, created_by)
VALUES (v_org_id, 'Treino C — Pernas e Abdômen', 'musculação', 'advanced', 'Dia de pernas completo', 60, v_instructor_id)
RETURNING id INTO v_template3_id;

INSERT INTO workout_template_exercises (template_id, exercise_id, order_index, sets, reps, rest_seconds) VALUES
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Agachamento Livre'), 1, 4, '8', 120),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Leg Press 45°'), 2, 4, '12', 90),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Cadeira Extensora'), 3, 3, '15', 60),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Mesa Flexora'), 4, 3, '15', 60),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Stiff'), 5, 3, '12', 90),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Panturrilha em Pé'), 6, 4, '20', 45),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Abdominal Crunch'), 7, 3, '20', 45),
  (v_template3_id, (SELECT id FROM exercises WHERE name = 'Prancha Frontal'), 8, 3, '45s', 45);

-- ============================================================================
-- 9. Assign plans to students
-- ============================================================================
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

-- ============================================================================
-- 10. Check-ins (últimos 30 dias)
-- ============================================================================
FOR v_i IN 0..29 LOOP
  -- Student 1: 4x/semana gym1
  IF mod(v_i, 2) = 0 AND mod(v_i, 7) <> 6 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student1_id, v_gym1_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '7 hours' + (random() * interval '2 hours'),
      (CURRENT_DATE - v_i) + interval '8 hours' + (random() * interval '1 hour'),
      45 + floor(random() * 30)::int);
  END IF;

  -- Student 2: quase todo dia gym1
  IF mod(v_i, 7) <> 0 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student2_id, v_gym1_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '17 hours' + (random() * interval '2 hours'),
      (CURRENT_DATE - v_i) + interval '18 hours' + (random() * interval '1 hour'),
      50 + floor(random() * 25)::int);
  END IF;

  -- Student 3: 3x/semana gym2
  IF mod(v_i, 7) IN (1, 3, 5) THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student3_id, v_gym2_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '10 hours' + (random() * interval '1 hour'),
      (CURRENT_DATE - v_i) + interval '11 hours' + (random() * interval '30 minutes'),
      40 + floor(random() * 20)::int);
  END IF;

  -- Student 5: 6x/semana, alterna gyms
  IF mod(v_i, 7) <> 0 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student5_id,
      CASE WHEN mod(v_i, 2) = 0 THEN v_gym1_id ELSE v_gym2_id END,
      'facial_controlid',
      (CURRENT_DATE - v_i) + interval '6 hours' + (random() * interval '1 hour'),
      (CURRENT_DATE - v_i) + interval '7 hours' + (random() * interval '1 hour'),
      55 + floor(random() * 30)::int);
  END IF;

  -- Student 6: esporádica gym2
  IF mod(v_i, 7) IN (2, 4) AND v_i < 20 THEN
    INSERT INTO check_ins (user_id, gym_id, method, checked_in_at, checked_out_at, duration_minutes)
    VALUES (v_student6_id, v_gym2_id, 'facial_controlid',
      (CURRENT_DATE - v_i) + interval '12 hours' + (random() * interval '2 hours'),
      (CURRENT_DATE - v_i) + interval '13 hours',
      30 + floor(random() * 15)::int);
  END IF;
END LOOP;

-- ============================================================================
-- 11. Control iD Devices
-- ============================================================================
INSERT INTO controlid_devices (gym_id, device_ip, device_id, device_model, serial_number, firmware_version, status, users_count, faces_count, last_heartbeat, webhook_configured, liveness_mode) VALUES
  (v_gym1_id, '192.168.1.100', 'CID-001', 'iDFace', 'SN-2024-001', '6.8.0.0', 'online', 85, 78, now() - interval '2 minutes', true, 1),
  (v_gym2_id, '192.168.2.100', 'CID-002', 'iDFace', 'SN-2024-002', '6.8.0.0', 'online', 52, 45, now() - interval '5 minutes', true, 1);

-- ============================================================================
-- 12. Notification Preferences
-- ============================================================================
INSERT INTO notification_preferences (user_id, push_enabled, email_enabled) VALUES
  (v_student1_id, true, true),
  (v_student2_id, true, true),
  (v_student3_id, true, false),
  (v_student4_id, false, true),
  (v_student5_id, true, true),
  (v_student6_id, true, true);

-- ============================================================================
-- 13. Class Types
-- ============================================================================
INSERT INTO class_types (organization_id, name, description, duration_minutes, max_capacity, color) VALUES
  (v_org_id, 'Spinning', 'Ciclismo indoor de alta intensidade', 45, 25, '#E74C3C'),
  (v_org_id, 'Yoga', 'Flexibilidade e respiração', 60, 15, '#9B59B6'),
  (v_org_id, 'Funcional', 'Treinamento funcional variado', 45, 20, '#F39C12'),
  (v_org_id, 'HIIT', 'Treino intervalado de alta intensidade', 30, 20, '#E67E22');

-- ============================================================================
-- 14. Gym Daily Metrics (30 dias — para analytics charts)
-- ============================================================================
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

-- ============================================================================
-- 15. Gym Monthly Metrics (6 meses — para monthly chart)
-- ============================================================================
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

RAISE NOTICE '✅ Seed completo! Dados inseridos com sucesso.';

END $$;
