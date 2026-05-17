-- ============================================================================
-- MITRA — Migration 00009: Professor-First Workout & AI System
-- New tables for instructor-built workouts, periodization, load tracking,
-- instructor profiles, student notes, AI training snapshots, and AI drafts.
-- ============================================================================

-- Extension for vector embeddings (professor style)
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE periodization_type AS ENUM ('single', 'ab', 'abc', 'abcd');
CREATE TYPE workout_plan_status AS ENUM ('draft', 'active', 'completed', 'archived');
CREATE TYPE day_label AS ENUM ('A', 'B', 'C', 'D');
CREATE TYPE exercise_technique AS ENUM ('normal', 'drop_set', 'rest_pause', 'super_set', 'bi_set', 'giant_set', 'FST7', 'myo_reps');
CREATE TYPE note_category AS ENUM ('progress', 'injury', 'preference', 'behavior', 'goal_update');
CREATE TYPE ai_draft_status AS ENUM ('pending_review', 'approved', 'rejected', 'expired');
CREATE TYPE difficulty_feedback AS ENUM ('too_easy', 'just_right', 'too_hard');

-- ============================================================================
-- 1. INSTRUCTOR PROFILES
-- Extends profiles table with instructor-specific metadata for AI learning
-- ============================================================================

CREATE TABLE instructor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  specialties TEXT[] DEFAULT '{}',                -- e.g. {'hipertrofia', 'emagrecimento', 'reabilitação'}
  methodology_notes TEXT,                          -- free-text about their philosophy
  preferred_exercises JSONB DEFAULT '[]',          -- [{exercise_id, reason}]
  preferred_rep_ranges JSONB DEFAULT '{}',         -- {hypertrophy: "8-12", strength: "3-6"}
  periodization_style periodization_type DEFAULT 'abc',
  default_rest_seconds INTEGER DEFAULT 60,
  avg_exercises_per_day INTEGER DEFAULT 6,
  certifications TEXT[] DEFAULT '{}',
  years_experience INTEGER,
  ai_profile_embedding VECTOR(1536),               -- OpenAI embedding of instructor style
  embedding_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_instructor_profiles_user ON instructor_profiles(user_id);

-- ============================================================================
-- 2. WORKOUT PLANS (Professor-built, replaces simple template assignment)
-- Supports A/B/C/D periodization with cycle tracking
-- ============================================================================

CREATE TABLE workout_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,        -- student
  instructor_id UUID NOT NULL REFERENCES profiles(id),                     -- professor who created
  title TEXT NOT NULL,
  goal TEXT,                                      -- 'hipertrofia', 'emagrecimento', 'condicionamento', 'reabilitação'
  periodization periodization_type NOT NULL DEFAULT 'abc',
  cycle_weeks INTEGER NOT NULL DEFAULT 4,          -- weeks before plan review
  current_week INTEGER NOT NULL DEFAULT 1,
  status workout_plan_status NOT NULL DEFAULT 'draft',
  notes TEXT,                                      -- general instructions from professor
  ai_generated BOOLEAN DEFAULT FALSE,
  ai_draft_id UUID,                                -- reference if created from AI draft
  ai_approved_by UUID REFERENCES profiles(id),     -- professor who approved AI draft
  starts_at DATE DEFAULT CURRENT_DATE,
  expires_at DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_wp_user ON workout_plans(user_id);
CREATE INDEX idx_wp_instructor ON workout_plans(instructor_id);
CREATE INDEX idx_wp_org ON workout_plans(organization_id);
CREATE INDEX idx_wp_status ON workout_plans(status) WHERE status = 'active';

-- ============================================================================
-- 3. WORKOUT PLAN DAYS (Each day in A/B/C/D split)
-- ============================================================================

CREATE TABLE workout_plan_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  day_label day_label NOT NULL,
  focus TEXT NOT NULL,                            -- 'Peito + Tríceps', 'Costas + Bíceps', etc.
  warmup_instructions TEXT,
  cooldown_instructions TEXT,
  estimated_duration INTEGER,                     -- minutes
  order_index INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(plan_id, day_label)
);

CREATE INDEX idx_wpd_plan ON workout_plan_days(plan_id);

-- ============================================================================
-- 4. WORKOUT PLAN EXERCISES (Exercises within each day)
-- ============================================================================

CREATE TABLE workout_plan_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id UUID NOT NULL REFERENCES workout_plan_days(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES exercises(id),
  order_index INTEGER NOT NULL,
  sets INTEGER NOT NULL DEFAULT 3,
  reps TEXT NOT NULL DEFAULT '12',                -- '12', '8-12', 'até falha', '15/12/10/8'
  load_kg DECIMAL(5,1),                           -- suggested starting load
  rest_seconds INTEGER DEFAULT 60,
  tempo TEXT,                                     -- e.g. '3-1-2-0' (eccentric-pause-concentric-pause)
  technique exercise_technique DEFAULT 'normal',
  superset_group INTEGER,                         -- NULL = solo, same number = grouped
  notes TEXT,                                     -- professor notes for this specific exercise
  progression_rule JSONB,                         -- {"type": "linear", "increment_kg": 2.5, "condition": "all_reps_completed"}
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_wpe_day ON workout_plan_exercises(day_id);
CREATE INDEX idx_wpe_exercise ON workout_plan_exercises(exercise_id);

-- ============================================================================
-- 5. EXERCISE LOAD HISTORY (Track every set the student performs)
-- Populated by trigger from workout_session_sets
-- ============================================================================

CREATE TABLE exercise_load_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES exercises(id),
  session_id UUID REFERENCES workout_sessions(id) ON DELETE SET NULL,
  plan_day_id UUID REFERENCES workout_plan_days(id) ON DELETE SET NULL,
  set_number INTEGER NOT NULL,
  reps_completed INTEGER,
  load_kg DECIMAL(6,2),
  difficulty difficulty_feedback,
  is_pr BOOLEAN DEFAULT FALSE,                    -- personal record flag
  performed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_elh_user_exercise ON exercise_load_history(user_id, exercise_id);
CREATE INDEX idx_elh_user_date ON exercise_load_history(user_id, performed_at DESC);
CREATE INDEX idx_elh_session ON exercise_load_history(session_id);
CREATE INDEX idx_elh_pr ON exercise_load_history(user_id, exercise_id) WHERE is_pr = TRUE;

-- ============================================================================
-- 6. INSTRUCTOR STUDENT NOTES
-- Private notes from professor about each student
-- ============================================================================

CREATE TABLE instructor_student_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  category note_category NOT NULL DEFAULT 'progress',
  note TEXT NOT NULL,
  is_pinned BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_isn_instructor_student ON instructor_student_notes(instructor_id, student_id);
CREATE INDEX idx_isn_student ON instructor_student_notes(student_id);
CREATE INDEX idx_isn_pinned ON instructor_student_notes(instructor_id, student_id) WHERE is_pinned = TRUE;

-- ============================================================================
-- 7. AI TRAINING SNAPSHOTS
-- Periodic snapshots of instructor style for AI learning
-- ============================================================================

CREATE TABLE ai_training_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  snapshot_data JSONB NOT NULL,                   -- aggregated patterns: avg sets, rep ranges, exercise preferences by goal, etc.
  plans_analyzed INTEGER NOT NULL DEFAULT 0,
  students_analyzed INTEGER NOT NULL DEFAULT 0,
  avg_exercises_per_day NUMERIC(4,1),
  common_techniques TEXT[],
  common_supersets JSONB,                         -- [{exercise_a, exercise_b, frequency}]
  embedding VECTOR(1536),                         -- style embedding for similarity
  model_version TEXT,                             -- which LLM version was used
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ats_instructor ON ai_training_snapshots(instructor_id, created_at DESC);

-- ============================================================================
-- 8. AI DRAFT PLANS
-- AI-generated workout drafts that professors review
-- ============================================================================

CREATE TABLE ai_draft_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  instructor_id UUID NOT NULL REFERENCES profiles(id),
  student_id UUID NOT NULL REFERENCES profiles(id),
  plan_data JSONB NOT NULL,                       -- full plan structure (days, exercises, sets, reps, etc.)
  reasoning TEXT,                                 -- AI explanation of choices
  context_used JSONB,                             -- what data the AI considered
  status ai_draft_status NOT NULL DEFAULT 'pending_review',
  instructor_feedback TEXT,                       -- feedback if rejected
  approved_plan_id UUID REFERENCES workout_plans(id) ON DELETE SET NULL,
  llm_model TEXT,                                 -- 'claude-3.5-sonnet', 'gpt-4-turbo'
  llm_tokens_used INTEGER,
  generation_time_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX idx_adp_instructor ON ai_draft_plans(instructor_id, status);
CREATE INDEX idx_adp_student ON ai_draft_plans(student_id);
CREATE INDEX idx_adp_pending ON ai_draft_plans(organization_id, status) WHERE status = 'pending_review';

-- ============================================================================
-- 9. AI ALERTS (Proactive notifications for professors)
-- ============================================================================

CREATE TABLE ai_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  instructor_id UUID REFERENCES profiles(id),     -- NULL = org-wide alert
  student_id UUID REFERENCES profiles(id),
  alert_type TEXT NOT NULL,                        -- 'stagnation', 'plan_expiring', 'low_adherence', 'pr_achieved', 'volume_drop'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}',                         -- structured data for the alert
  severity TEXT DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ai_alerts_instructor ON ai_alerts(instructor_id, is_read, created_at DESC);
CREATE INDEX idx_ai_alerts_org ON ai_alerts(organization_id, created_at DESC);

-- ============================================================================
-- 10. WORKOUT SESSION EXERCISES (Detailed per-exercise session tracking)
-- Links sessions to specific plan days for better tracking
-- ============================================================================

ALTER TABLE workout_sessions
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES workout_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS plan_day_id UUID REFERENCES workout_plan_days(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS overall_difficulty difficulty_feedback;

CREATE INDEX IF NOT EXISTS idx_ws_plan ON workout_sessions(plan_id);

-- Add plan reference to workout_session_sets
ALTER TABLE workout_session_sets
  ADD COLUMN IF NOT EXISTS plan_exercise_id UUID REFERENCES workout_plan_exercises(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS difficulty difficulty_feedback,
  ADD COLUMN IF NOT EXISTS is_warmup BOOLEAN DEFAULT FALSE;

-- ============================================================================
-- 11. FUNCTIONS & TRIGGERS
-- ============================================================================

-- Function: Auto-detect PR on exercise_load_history insert
CREATE OR REPLACE FUNCTION fn_check_exercise_pr()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_max_load DECIMAL(6,2);
BEGIN
  SELECT COALESCE(MAX(load_kg), 0) INTO v_max_load
  FROM exercise_load_history
  WHERE user_id = NEW.user_id
    AND exercise_id = NEW.exercise_id
    AND id != NEW.id;

  IF NEW.load_kg > v_max_load AND NEW.load_kg > 0 THEN
    NEW.is_pr := TRUE;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_check_exercise_pr
  BEFORE INSERT ON exercise_load_history
  FOR EACH ROW EXECUTE FUNCTION fn_check_exercise_pr();

-- Function: Auto-populate exercise_load_history from workout_session_sets
CREATE OR REPLACE FUNCTION fn_populate_load_history()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID;
  v_plan_day_id UUID;
BEGIN
  -- Get user_id from the session
  SELECT ws.user_id, ws.plan_day_id INTO v_user_id, v_plan_day_id
  FROM workout_sessions ws
  WHERE ws.id = NEW.session_id;

  IF v_user_id IS NOT NULL AND NEW.exercise_id IS NOT NULL AND NEW.is_warmup IS NOT TRUE THEN
    INSERT INTO exercise_load_history (
      user_id, exercise_id, session_id, plan_day_id,
      set_number, reps_completed, load_kg, difficulty, performed_at
    ) VALUES (
      v_user_id, NEW.exercise_id, NEW.session_id, v_plan_day_id,
      NEW.set_number, NEW.reps, NEW.weight_kg, NEW.difficulty, NOW()
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_populate_load_history
  AFTER INSERT ON workout_session_sets
  FOR EACH ROW EXECUTE FUNCTION fn_populate_load_history();

-- Function: Update workout_plans.current_week weekly
CREATE OR REPLACE FUNCTION fn_advance_plan_weeks()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE workout_plans
  SET current_week = current_week + 1,
      updated_at = NOW()
  WHERE status = 'active'
    AND current_week < cycle_weeks;

  -- Auto-complete plans that exceeded cycle weeks
  UPDATE workout_plans
  SET status = 'completed',
      updated_at = NOW()
  WHERE status = 'active'
    AND current_week >= cycle_weeks
    AND expires_at IS NOT NULL
    AND expires_at <= CURRENT_DATE;
END;
$$;

-- Function: Update instructor_profiles.updated_at
CREATE OR REPLACE FUNCTION fn_update_instructor_profile_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_instructor_profile_timestamp
  BEFORE UPDATE ON instructor_profiles
  FOR EACH ROW EXECUTE FUNCTION fn_update_instructor_profile_timestamp();

-- Function: Update workout_plans.updated_at
CREATE OR REPLACE FUNCTION fn_update_workout_plan_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_workout_plan_timestamp
  BEFORE UPDATE ON workout_plans
  FOR EACH ROW EXECUTE FUNCTION fn_update_workout_plan_timestamp();

-- ============================================================================
-- 12. ROW-LEVEL SECURITY
-- ============================================================================

ALTER TABLE instructor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_plan_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_plan_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercise_load_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE instructor_student_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_training_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_draft_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_alerts ENABLE ROW LEVEL SECURITY;

-- Instructor profiles: instructors see own, admins see all
CREATE POLICY "instructor_profiles_own" ON instructor_profiles
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('manager', 'owner', 'admin')
      AND p.organization_id = (SELECT p2.organization_id FROM profiles p2 WHERE p2.id = instructor_profiles.user_id)
    )
  );

-- Workout plans: student sees own active plans, instructor sees plans they created, admin sees all in org
CREATE POLICY "workout_plans_access" ON workout_plans
  FOR ALL USING (
    user_id = auth.uid()
    OR instructor_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('manager', 'owner', 'admin')
      AND p.organization_id = workout_plans.organization_id
    )
  );

-- Plan days: inherit from workout_plans
CREATE POLICY "workout_plan_days_access" ON workout_plan_days
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = workout_plan_days.plan_id
      AND (
        wp.user_id = auth.uid()
        OR wp.instructor_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid()
          AND p.role IN ('manager', 'owner', 'admin')
          AND p.organization_id = wp.organization_id
        )
      )
    )
  );

-- Plan exercises: inherit from days → plans
CREATE POLICY "workout_plan_exercises_access" ON workout_plan_exercises
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM workout_plan_days wpd
      JOIN workout_plans wp ON wp.id = wpd.plan_id
      WHERE wpd.id = workout_plan_exercises.day_id
      AND (
        wp.user_id = auth.uid()
        OR wp.instructor_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid()
          AND p.role IN ('manager', 'owner', 'admin')
          AND p.organization_id = wp.organization_id
        )
      )
    )
  );

-- Exercise load history: student sees own, instructor sees students in org
CREATE POLICY "exercise_load_history_access" ON exercise_load_history
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('instructor', 'manager', 'owner', 'admin')
      AND p.organization_id = (SELECT p2.organization_id FROM profiles p2 WHERE p2.id = exercise_load_history.user_id)
    )
  );

-- Instructor notes: only the instructor who wrote them + admins
CREATE POLICY "instructor_notes_access" ON instructor_student_notes
  FOR ALL USING (
    instructor_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('manager', 'owner', 'admin')
      AND p.organization_id = (SELECT p2.organization_id FROM profiles p2 WHERE p2.id = instructor_student_notes.instructor_id)
    )
  );

-- AI training snapshots: instructor + admins
CREATE POLICY "ai_snapshots_access" ON ai_training_snapshots
  FOR ALL USING (
    instructor_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('manager', 'owner', 'admin')
    )
  );

-- AI draft plans: instructor + admins
CREATE POLICY "ai_drafts_access" ON ai_draft_plans
  FOR ALL USING (
    instructor_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('manager', 'owner', 'admin')
      AND p.organization_id = ai_draft_plans.organization_id
    )
  );

-- AI alerts: instructor + admins
CREATE POLICY "ai_alerts_access" ON ai_alerts
  FOR ALL USING (
    instructor_id = auth.uid()
    OR (instructor_id IS NULL AND EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('manager', 'owner', 'admin')
      AND p.organization_id = ai_alerts.organization_id
    ))
  );

-- ============================================================================
-- 13. CRON JOBS
-- ============================================================================

-- Weekly: advance plan weeks (every Monday at 3am)
SELECT cron.schedule(
  'advance-plan-weeks',
  '0 3 * * 1',
  $$SELECT fn_advance_plan_weeks()$$
);

-- ============================================================================
-- 14. HELPER VIEWS
-- ============================================================================

-- View: Student training overview (for instructor dashboard)
CREATE OR REPLACE VIEW v_student_training_overview AS
SELECT
  p.id AS student_id,
  p.full_name,
  p.avatar_url,
  p.last_checkin_at,
  p.current_streak,
  p.organization_id,
  wp.id AS active_plan_id,
  wp.title AS active_plan_title,
  wp.periodization,
  wp.current_week,
  wp.cycle_weeks,
  wp.instructor_id,
  wp.starts_at AS plan_started_at,
  wp.expires_at AS plan_expires_at,
  (
    SELECT COUNT(*)
    FROM workout_sessions ws
    WHERE ws.user_id = p.id
      AND ws.started_at >= NOW() - INTERVAL '7 days'
  ) AS sessions_last_7d,
  (
    SELECT COUNT(*)
    FROM workout_sessions ws
    WHERE ws.user_id = p.id
      AND ws.started_at >= NOW() - INTERVAL '30 days'
  ) AS sessions_last_30d,
  (
    SELECT MAX(ws.started_at)
    FROM workout_sessions ws
    WHERE ws.user_id = p.id
  ) AS last_workout_at
FROM profiles p
LEFT JOIN workout_plans wp ON wp.user_id = p.id AND wp.status = 'active'
WHERE p.role = 'student';

-- View: Exercise PR leaderboard per user
CREATE OR REPLACE VIEW v_exercise_prs AS
SELECT DISTINCT ON (elh.user_id, elh.exercise_id)
  elh.user_id,
  elh.exercise_id,
  e.name AS exercise_name,
  e.muscle_group,
  elh.load_kg AS pr_load_kg,
  elh.reps_completed AS pr_reps,
  elh.performed_at AS pr_date
FROM exercise_load_history elh
JOIN exercises e ON e.id = elh.exercise_id
WHERE elh.is_pr = TRUE
ORDER BY elh.user_id, elh.exercise_id, elh.load_kg DESC;

-- ============================================================================
-- END OF MIGRATION 00009
-- ============================================================================
