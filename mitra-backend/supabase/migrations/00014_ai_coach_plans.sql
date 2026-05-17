-- ============================================================================
-- 00014 — AI Coach Plans (tabela B2C do app — faltava no schema)
-- ============================================================================
-- A rota app-api/routes/ai-coach.ts (history/generate/feedback) e o tipo
-- compartilhado @mitra/types#AiCoachPlan dependem desta tabela, que nunca foi
-- criada (a 00009 criou apenas o schema B2B de instrutor: ai_draft_plans etc).
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_coach_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  request JSONB NOT NULL,
  plan JSONB NOT NULL,
  feedback_rating INTEGER CHECK (feedback_rating BETWEEN 1 AND 5),
  feedback_comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Rate limit (gerações por janela de 24h) e history fazem filtro por
-- user_id + created_at.
CREATE INDEX IF NOT EXISTS idx_ai_coach_plans_user_created
  ON ai_coach_plans (user_id, created_at DESC);

ALTER TABLE ai_coach_plans ENABLE ROW LEVEL SECURITY;

-- O usuário só enxerga/gera/avalia os próprios planos.
CREATE POLICY ai_coach_plans_select ON ai_coach_plans
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY ai_coach_plans_insert ON ai_coach_plans
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY ai_coach_plans_update ON ai_coach_plans
  FOR UPDATE TO authenticated USING (user_id = auth.uid());
-- Service role (jobs/admin) tem acesso total.
CREATE POLICY ai_coach_plans_service ON ai_coach_plans
  FOR ALL USING (auth.role() = 'service_role');
