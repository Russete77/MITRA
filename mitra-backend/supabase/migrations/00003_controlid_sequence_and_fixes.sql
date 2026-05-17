-- ============================================================================
-- MITRA - Migration 00003: Control iD Sequence + Fixes
-- ============================================================================
-- TD-014: Sequência atômica para IDs de usuário no Control iD
--         Substitui Math.random() que tinha risco de colisão.
-- TD-004: Função helper para gerar IDs com segurança.
-- ============================================================================

-- ══════════════════════════════════════════════════════════════════
-- 1. Sequência atômica para Control iD user IDs (TD-014)
-- ══════════════════════════════════════════════════════════════════

-- Criar sequência começando em 10000 (faixa: 10000-99999)
CREATE SEQUENCE IF NOT EXISTS controlid_user_id_seq
  START WITH 10000
  INCREMENT BY 1
  MINVALUE 10000
  MAXVALUE 99999
  NO CYCLE;

-- Avançar sequência para além dos IDs já atribuídos
DO $$
DECLARE
  max_id INTEGER;
BEGIN
  SELECT COALESCE(MAX(controlid_user_id), 9999) INTO max_id FROM profiles;
  IF max_id >= 10000 THEN
    PERFORM setval('controlid_user_id_seq', max_id);
  END IF;
END $$;

-- Função para obter próximo ID atômico
CREATE OR REPLACE FUNCTION next_controlid_user_id()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN nextval('controlid_user_id_seq');
END;
$$;

-- Adicionar constraint de unicidade no controlid_user_id (se não existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_controlid_user_id_unique'
  ) THEN
    ALTER TABLE profiles
    ADD CONSTRAINT profiles_controlid_user_id_unique
    UNIQUE (controlid_user_id);
  END IF;
END $$;

-- ══════════════════════════════════════════════════════════════════
-- 2. Função helper para buscar user_id por email (TD-015)
-- ══════════════════════════════════════════════════════════════════
-- Usada pelo auth-hooks password-reset sem carregar todos os users.

CREATE OR REPLACE FUNCTION get_user_id_by_email(p_email TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = p_email
  LIMIT 1;

  RETURN v_user_id;
END;
$$;

-- ══════════════════════════════════════════════════════════════════
-- 3. Índice para webhook de pagamento (performance)
-- ══════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_payments_asaas_payment_id
  ON payments(asaas_payment_id)
  WHERE asaas_payment_id IS NOT NULL;

-- ══════════════════════════════════════════════════════════════════
-- 4. Adicionar CONTROLID_WEBHOOK_SECRET ao .env (documentação)
-- ══════════════════════════════════════════════════════════════════
-- NOTA: Adicionar ao .env.example:
--   CONTROLID_WEBHOOK_SECRET=xxxx
-- E configurar nos dispositivos Control iD para enviar no header:
--   x-controlid-secret: <mesmo valor>

COMMENT ON SEQUENCE controlid_user_id_seq IS
  'Sequência atômica para gerar IDs de usuário no Control iD. Faixa: 10000-99999. Substitui Math.random() (TD-014).';
