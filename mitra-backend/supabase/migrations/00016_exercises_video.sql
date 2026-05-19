-- ============================================================================
-- MITRA - Migration 016: Duração do vídeo de demonstração dos exercícios
-- ============================================================================
-- `video_url` já existe desde 00001. Adiciona apenas a duração (segundos)
-- para a UI formatar "M:SS". Idempotente (IF NOT EXISTS).
-- ============================================================================

ALTER TABLE exercises
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS video_duration_seconds INTEGER;

COMMENT ON COLUMN exercises.video_duration_seconds IS
  'Duração do vídeo de demonstração em segundos (UI formata M:SS). NULL = sem vídeo.';
