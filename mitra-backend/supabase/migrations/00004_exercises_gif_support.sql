-- ============================================================================
-- MITRA - Migration 004: Suporte a GIFs Animados nos Exercícios
-- ============================================================================
-- Adiciona campos para GIFs animados 3D, categorização expandida,
-- e estrutura para a API de mídia de exercícios.
-- ============================================================================

-- 1. Novos campos na tabela exercises
ALTER TABLE exercises
  ADD COLUMN IF NOT EXISTS gif_url TEXT,
  ADD COLUMN IF NOT EXISTS secondary_muscles TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS movement_pattern TEXT,
  ADD COLUMN IF NOT EXISTS exercise_type TEXT DEFAULT 'isolation',
  ADD COLUMN IF NOT EXISTS is_compound BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS name_en TEXT,
  ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS gif_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Índices para busca eficiente
CREATE INDEX IF NOT EXISTS idx_exercises_equipment ON exercises(equipment);
CREATE INDEX IF NOT EXISTS idx_exercises_difficulty ON exercises(difficulty);
CREATE INDEX IF NOT EXISTS idx_exercises_movement ON exercises(movement_pattern);
CREATE INDEX IF NOT EXISTS idx_exercises_type ON exercises(exercise_type);
CREATE INDEX IF NOT EXISTS idx_exercises_slug ON exercises(slug);
CREATE INDEX IF NOT EXISTS idx_exercises_gif_status ON exercises(gif_status);

-- 3. Tabela de categorias de equipamento (normalizada)
CREATE TABLE IF NOT EXISTS exercise_equipment (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  name_en TEXT,
  icon_url TEXT,
  sort_order INTEGER DEFAULT 0
);

INSERT INTO exercise_equipment (name, name_en, sort_order) VALUES
  ('Barra', 'Barbell', 1),
  ('Halter', 'Dumbbell', 2),
  ('Máquina', 'Machine', 3),
  ('Cabo', 'Cable', 4),
  ('Livre', 'Bodyweight', 5),
  ('Kettlebell', 'Kettlebell', 6),
  ('Elástico', 'Resistance Band', 7),
  ('Bola Suíça', 'Swiss Ball', 8),
  ('TRX/Suspensão', 'Suspension', 9),
  ('Smith', 'Smith Machine', 10),
  ('Anilha', 'Plate', 11),
  ('Banco', 'Bench', 12),
  ('Corda', 'Rope', 13),
  ('Rolo', 'Foam Roller', 14)
ON CONFLICT (name) DO NOTHING;

-- 4. Tabela de grupos musculares (normalizada)
CREATE TABLE IF NOT EXISTS muscle_groups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  name_en TEXT,
  body_region TEXT NOT NULL, -- 'upper', 'lower', 'core'
  icon_url TEXT,
  sort_order INTEGER DEFAULT 0
);

INSERT INTO muscle_groups (name, name_en, body_region, sort_order) VALUES
  ('Peito', 'Chest', 'upper', 1),
  ('Costas', 'Back', 'upper', 2),
  ('Ombros', 'Shoulders', 'upper', 3),
  ('Bíceps', 'Biceps', 'upper', 4),
  ('Tríceps', 'Triceps', 'upper', 5),
  ('Antebraço', 'Forearms', 'upper', 6),
  ('Trapézio', 'Traps', 'upper', 7),
  ('Quadríceps', 'Quadriceps', 'lower', 8),
  ('Posterior', 'Hamstrings', 'lower', 9),
  ('Glúteo', 'Glutes', 'lower', 10),
  ('Panturrilha', 'Calves', 'lower', 11),
  ('Adutor', 'Adductors', 'lower', 12),
  ('Abdutor', 'Abductors', 'lower', 13),
  ('Abdômen', 'Abs', 'core', 14),
  ('Oblíquos', 'Obliques', 'core', 15),
  ('Lombar', 'Lower Back', 'core', 16),
  ('Cardio', 'Cardio', 'core', 17)
ON CONFLICT (name) DO NOTHING;

-- 5. Storage bucket para GIFs (se não existir)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'exercise-gifs',
  'exercise-gifs',
  TRUE,
  10485760, -- 10MB max por GIF
  ARRAY['image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Política: leitura pública
CREATE POLICY "GIFs de exercícios são públicos" ON storage.objects
  FOR SELECT USING (bucket_id = 'exercise-gifs');

-- Política: apenas staff pode upload
CREATE POLICY "Staff pode fazer upload de GIFs" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'exercise-gifs'
    AND auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('instructor', 'receptionist', 'manager', 'owner', 'admin')
    )
  );

-- 6. Função para gerar slug automaticamente
CREATE OR REPLACE FUNCTION generate_exercise_slug()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.slug IS NULL THEN
    NEW.slug := lower(
      regexp_replace(
        regexp_replace(
          unaccent(NEW.name),
          '[^a-zA-Z0-9\s-]', '', 'g'
        ),
        '\s+', '-', 'g'
      )
    );
    -- Garantir unicidade
    IF EXISTS (SELECT 1 FROM exercises WHERE slug = NEW.slug AND id != COALESCE(NEW.id, uuid_nil())) THEN
      NEW.slug := NEW.slug || '-' || substr(gen_random_uuid()::text, 1, 4);
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_exercise_slug
  BEFORE INSERT OR UPDATE ON exercises
  FOR EACH ROW
  EXECUTE FUNCTION generate_exercise_slug();

-- 7. Trigger para updated_at
CREATE OR REPLACE FUNCTION update_exercises_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_exercises_updated_at
  BEFORE UPDATE ON exercises
  FOR EACH ROW
  EXECUTE FUNCTION update_exercises_timestamp();

-- 8. Comentários
COMMENT ON COLUMN exercises.gif_url IS 'URL do GIF animado 3D mostrando a execução do exercício';
COMMENT ON COLUMN exercises.gif_status IS 'Status do GIF: pending, in_progress, completed, failed';
COMMENT ON COLUMN exercises.secondary_muscles IS 'Músculos secundários trabalhados (array)';
COMMENT ON COLUMN exercises.movement_pattern IS 'Padrão de movimento: push, pull, squat, hinge, carry, rotation';
COMMENT ON COLUMN exercises.exercise_type IS 'compound ou isolation';
COMMENT ON COLUMN exercises.slug IS 'Slug URL-friendly único para identificação';
COMMENT ON COLUMN exercises.name_en IS 'Nome em inglês para referência e busca';
COMMENT ON TABLE muscle_groups IS 'Catálogo normalizado de grupos musculares';
COMMENT ON TABLE exercise_equipment IS 'Catálogo normalizado de equipamentos';
