-- ============================================================================
-- MITRA - 00010 Security Hardening
-- ============================================================================
-- Fecha lacunas de RLS apontadas na auditoria CTO:
--  B7: views/materialized views com PII NÃO respeitam RLS — REVOKE de anon/authenticated
--  B8: tabelas sensíveis sem RLS (organizations, subscription_changes)
-- O acesso legítimo do staff a esses dados é feito via admin-api (service role),
-- que ignora RLS por design; portanto restringir o acesso direto não quebra o app.
-- ============================================================================

-- ── B8.1: organizations ─────────────────────────────────────────────────────
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS organizations_select_own ON organizations;
CREATE POLICY organizations_select_own ON organizations
  FOR SELECT USING (
    id = (SELECT organization_id FROM profiles WHERE id = auth.uid())
  );

DROP POLICY IF EXISTS organizations_service_all ON organizations;
CREATE POLICY organizations_service_all ON organizations
  FOR ALL USING (auth.role() = 'service_role');

-- ── B8.2: subscription_changes (trilha de auditoria financeira) ──────────────
ALTER TABLE subscription_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscription_changes_staff_select ON subscription_changes;
CREATE POLICY subscription_changes_staff_select ON subscription_changes
  FOR SELECT USING (is_staff());

DROP POLICY IF EXISTS subscription_changes_service_all ON subscription_changes;
CREATE POLICY subscription_changes_service_all ON subscription_changes
  FOR ALL USING (auth.role() = 'service_role');

-- ── B7: views / materialized views com PII ──────────────────────────────────
-- RLS não se aplica a (materialized) views. Remover SELECT de anon/authenticated.
-- O staff lê via admin-api (service role).
DO $$
DECLARE
  v_obj TEXT;
BEGIN
  FOREACH v_obj IN ARRAY ARRAY[
    'churn_risk_scores',
    'occupancy_predictions',
    'db_health_stats',
    'v_student_training_overview',
    'v_exercise_prs'
  ] LOOP
    IF to_regclass(v_obj) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON %I FROM anon, authenticated', v_obj);
      EXECUTE format('GRANT SELECT ON %I TO service_role', v_obj);
    END IF;
  END LOOP;
END $$;
