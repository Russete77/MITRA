-- ============================================================================
-- 00013 — Fix search_path: incluir schema extensions
-- ============================================================================

-- O Supabase instala extensões no schema "extensions". Pinar search_path em
-- "public, pg_temp" quebrou funções que usam unaccent()/uuid_*() (00004).
-- Correto: incluir o schema extensions no search_path de todas as funções.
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
      EXECUTE format('ALTER FUNCTION %s SET search_path = public, extensions, pg_temp', r.sig);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END LOOP;
END $$;
