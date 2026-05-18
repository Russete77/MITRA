-- ============================================================================
-- MITRA - 00015 Messaging (F2)
-- ============================================================================
-- Mensageria bidirecional: threads coach/support (modelo pool da unidade),
-- mensagens com anexo de imagem, RLS via função única, Realtime em messages.
-- Escrita só por service role (Edge Functions); leitura por RLS.
-- ============================================================================

-- ── Tabelas ─────────────────────────────────────────────────────────────────
CREATE TABLE message_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('coach','support')),
  last_message_at TIMESTAMPTZ,
  last_message_preview TEXT,
  student_last_read_at TIMESTAMPTZ,
  staff_last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT message_threads_student_kind_uniq UNIQUE (student_id, kind)
);
CREATE INDEX idx_threads_org_kind ON message_threads (organization_id, kind, last_message_at DESC);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id),
  sender_role TEXT NOT NULL CHECK (sender_role IN ('student','staff')),
  body TEXT,
  attachment_path TEXT,
  attachment_type TEXT CHECK (attachment_type IN ('image')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT messages_body_or_attachment CHECK (body IS NOT NULL OR attachment_path IS NOT NULL)
);
CREATE INDEX idx_messages_thread_created ON messages (thread_id, created_at DESC);

-- ── Função única de acesso (fonte da regra de pool) ─────────────────────────
CREATE OR REPLACE FUNCTION messaging_can_access_thread(p_uid UUID, p_thread_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM message_threads t
    WHERE t.id = p_thread_id
      AND (
        t.student_id = p_uid
        OR EXISTS (
          SELECT 1 FROM profiles pr
          WHERE pr.id = p_uid
            AND pr.organization_id = t.organization_id
            AND (
              (t.kind = 'coach'   AND pr.role = 'instructor')
              OR (t.kind = 'support' AND pr.role IN ('receptionist','manager','owner','admin'))
            )
        )
      )
  );
$$;
REVOKE ALL ON FUNCTION messaging_can_access_thread(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION messaging_can_access_thread(UUID, UUID) TO authenticated, service_role;

-- ── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE message_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY threads_select ON message_threads
  FOR SELECT TO authenticated
  USING (messaging_can_access_thread(auth.uid(), id));

-- PERF NOTE: messaging_can_access_thread é chamada por linha; STABLE permite cache
-- por statement. Para históricos grandes considerar policy com join no futuro.
CREATE POLICY messages_select ON messages
  FOR SELECT TO authenticated
  USING (messaging_can_access_thread(auth.uid(), thread_id));
-- Sem policies de INSERT/UPDATE/DELETE: escrita só via service role.

-- ── Realtime ────────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='messages') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE messages;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='message_threads') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE message_threads;
  END IF;
END $$;

-- ── Storage: bucket privado + policy de leitura ─────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('message-attachments', 'message-attachments', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY message_attachments_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'message-attachments'
    AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
    AND messaging_can_access_thread(
      auth.uid(),
      split_part(name, '/', 1)::uuid
    )
  );
-- INSERT/UPDATE/DELETE no bucket: nenhuma policy → só service role (signed URL).
