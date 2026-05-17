-- ============================================================================
-- 00012 — Function search_path (todas as funções public)
-- ============================================================================

-- Fixa search_path em TODAS as funções do schema public (não só SECURITY DEFINER)
-- Limpa o restante dos WARN function_search_path_mutable.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
  LOOP
    BEGIN
      EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', r.sig);
    EXCEPTION WHEN OTHERS THEN
      -- ignora funções de extensão que não podem ser alteradas
      NULL;
    END;
  END LOOP;
END $$;
