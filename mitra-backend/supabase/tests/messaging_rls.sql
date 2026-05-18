-- Verificação manual de RLS de mensageria.
-- Executar via Supabase MCP execute_sql OU psql contra o branch de dev.
-- Pré-requisito: existir 1 org com 1 student, 1 instructor, 1 receptionist
-- (use IDs reais do seed). Substituir os :ids antes de rodar.

-- Seed mínimo (idempotente) para o teste — ajustar org_id existente:
-- (este bloco assume profiles já existentes; cria 2 threads + 2 mensagens)
DO $$
DECLARE v_org UUID; v_student UUID; v_instr UUID; v_recep UUID;
        v_tc UUID; v_ts UUID;
BEGIN
  SELECT organization_id INTO v_org FROM profiles WHERE role='student' LIMIT 1;
  SELECT id INTO v_student FROM profiles WHERE role='student' AND organization_id=v_org LIMIT 1;
  SELECT id INTO v_instr   FROM profiles WHERE role='instructor' AND organization_id=v_org LIMIT 1;
  SELECT id INTO v_recep   FROM profiles WHERE role='receptionist' AND organization_id=v_org LIMIT 1;

  INSERT INTO message_threads(organization_id, student_id, kind)
  VALUES (v_org, v_student, 'coach')
  ON CONFLICT (student_id, kind) DO UPDATE SET organization_id=EXCLUDED.organization_id
  RETURNING id INTO v_tc;
  INSERT INTO message_threads(organization_id, student_id, kind)
  VALUES (v_org, v_student, 'support')
  ON CONFLICT (student_id, kind) DO UPDATE SET organization_id=EXCLUDED.organization_id
  RETURNING id INTO v_ts;

  DELETE FROM messages WHERE thread_id IN (v_tc, v_ts);

  INSERT INTO messages(thread_id, sender_id, sender_role, body)
  VALUES (v_tc, v_student, 'student', 'oi coach'),
         (v_ts, v_student, 'student', 'oi suporte');

  ASSERT messaging_can_access_thread(v_student, v_tc),  'student deve acessar coach';
  ASSERT messaging_can_access_thread(v_student, v_ts),  'student deve acessar support';
  ASSERT messaging_can_access_thread(v_instr,  v_tc),  'instrutor deve acessar coach';
  ASSERT NOT messaging_can_access_thread(v_instr, v_ts), 'instrutor NAO acessa support';
  ASSERT messaging_can_access_thread(v_recep,  v_ts),  'recepcao deve acessar support';
  ASSERT NOT messaging_can_access_thread(v_recep, v_tc), 'recepcao NAO acessa coach';
  RAISE NOTICE 'RLS messaging: TODAS as asserções passaram';
END $$;
