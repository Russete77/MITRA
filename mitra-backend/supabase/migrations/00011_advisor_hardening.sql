-- ============================================================================
-- 00011 — Advisor Hardening
-- Corrige ERRORs/WARN reportados por supabase get_advisors após o seed inicial.
-- ============================================================================

-- 1. RLS nos catálogos públicos (ERROR rls_disabled_in_public)
ALTER TABLE exercise_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE muscle_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY exercise_equipment_select ON exercise_equipment FOR SELECT TO authenticated USING (true);
CREATE POLICY exercise_equipment_staff ON exercise_equipment FOR ALL USING (is_staff());
CREATE POLICY muscle_groups_select ON muscle_groups FOR SELECT TO authenticated USING (true);
CREATE POLICY muscle_groups_staff ON muscle_groups FOR ALL USING (is_staff());

-- 2. Hardening: fixar search_path em todas as funções SECURITY DEFINER do schema public
-- (WARN function_search_path_mutable — mitiga search_path injection)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', r.sig);
  END LOOP;
END $$;
