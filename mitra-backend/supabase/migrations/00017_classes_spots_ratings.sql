-- ============================================================================
-- MITRA - Migration 017: Lugares (bike/spot) em aulas + avaliações de aula
-- ============================================================================
-- spot_count NULL = aula sem lugar marcado (yoga/funcional). >0 = grade de bikes.
-- class_ratings: nota do aluno p/ a aula+instrutor após presença (1 por booking).
-- Idempotente.
-- ============================================================================

ALTER TABLE class_types
  ADD COLUMN IF NOT EXISTS spot_count INTEGER;

ALTER TABLE class_bookings
  ADD COLUMN IF NOT EXISTS spot_number INTEGER;

-- Um lugar/bike por (aula, data) entre reservas não-canceladas ativas.
-- Fecha a corrida TOCTOU: a 2ª reserva simultânea do mesmo lugar falha no INSERT.
CREATE UNIQUE INDEX IF NOT EXISTS idx_cb_spot_unique
  ON class_bookings (class_schedule_id, class_date, spot_number)
  WHERE spot_number IS NOT NULL AND status IN ('confirmed', 'attended');

CREATE TABLE IF NOT EXISTS class_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES class_bookings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  class_schedule_id UUID NOT NULL REFERENCES class_schedules(id) ON DELETE CASCADE,
  instructor_id UUID REFERENCES profiles(id),
  stars INTEGER NOT NULL CHECK (stars >= 1 AND stars <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_class_ratings_user ON class_ratings(user_id);
CREATE INDEX IF NOT EXISTS idx_class_ratings_instructor ON class_ratings(instructor_id);

ALTER TABLE class_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS class_ratings_select_own ON class_ratings;
CREATE POLICY class_ratings_select_own ON class_ratings
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS class_ratings_write_own ON class_ratings;
CREATE POLICY class_ratings_write_own ON class_ratings
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

COMMENT ON COLUMN class_types.spot_count IS
  'Nº de lugares/bikes marcados (NULL = aula sem lugar fixo).';
COMMENT ON COLUMN class_bookings.spot_number IS
  'Lugar/bike escolhido (NULL quando a aula não tem lugares).';
