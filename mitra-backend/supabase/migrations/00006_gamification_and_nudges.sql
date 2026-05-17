-- ============================================================================
-- MITRA — Migration 00006: Gamification (Badges, XP, Levels) + Inactivity Nudges
-- ============================================================================

-- ============================================================================
-- 1. Badges/Achievements System
-- ============================================================================

-- Badge definitions
CREATE TABLE badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL, -- emoji or icon name
  category TEXT NOT NULL CHECK (category IN ('streak', 'checkin', 'workout', 'social', 'special')),
  requirement_type TEXT NOT NULL CHECK (requirement_type IN ('checkin_count', 'streak_days', 'workout_count', 'months_active', 'first_action')),
  requirement_value INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 10,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- User earned badges
CREATE TABLE user_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, badge_id)
);

-- User level/XP tracking (add columns to profiles)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS xp INTEGER DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS level INTEGER DEFAULT 1;

-- ============================================================================
-- 2. Seed badges data
-- ============================================================================

INSERT INTO badges (slug, name, description, icon, category, requirement_type, requirement_value, xp_reward, sort_order) VALUES
-- Streak badges
('streak_3', 'Consistente', '3 dias seguidos de treino', '🔥', 'streak', 'streak_days', 3, 10, 1),
('streak_7', 'Semana Perfeita', '7 dias seguidos', '⚡', 'streak', 'streak_days', 7, 25, 2),
('streak_14', 'Imparável', '14 dias seguidos', '💪', 'streak', 'streak_days', 14, 50, 3),
('streak_30', 'Lenda', '30 dias seguidos', '👑', 'streak', 'streak_days', 30, 100, 4),
-- Check-in milestones
('checkin_1', 'Primeiro Passo', 'Primeiro check-in realizado', '🎉', 'checkin', 'checkin_count', 1, 5, 10),
('checkin_10', 'Frequentador', '10 check-ins no total', '🏃', 'checkin', 'checkin_count', 10, 15, 11),
('checkin_50', 'Dedicado', '50 check-ins no total', '🏆', 'checkin', 'checkin_count', 50, 30, 12),
('checkin_100', 'Centurião', '100 check-ins no total', '💯', 'checkin', 'checkin_count', 100, 50, 13),
('checkin_365', 'Maratonista', '365 check-ins no total', '🏅', 'checkin', 'checkin_count', 365, 100, 14),
-- Workout badges
('workout_1', 'Treino Inaugural', 'Primeiro treino completo', '🎯', 'workout', 'workout_count', 1, 5, 20),
('workout_25', 'Atleta', '25 treinos completos', '🤸', 'workout', 'workout_count', 25, 30, 21),
('workout_100', 'Máquina', '100 treinos completos', '🦾', 'workout', 'workout_count', 100, 75, 22),
-- Loyalty
('months_3', 'Trimestral', '3 meses como membro', '📅', 'social', 'months_active', 3, 20, 30),
('months_6', 'Semestral', '6 meses como membro', '🌟', 'social', 'months_active', 6, 40, 31),
('months_12', 'Veterano', '1 ano como membro', '🎖️', 'social', 'months_active', 12, 100, 32),
-- First action
('first_facial', 'Face Cadastrada', 'Cadastro facial realizado', '🤳', 'special', 'first_action', 1, 10, 40)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 3. Function to check and award badges
-- ============================================================================

CREATE OR REPLACE FUNCTION check_and_award_badges(p_user_id UUID)
RETURNS TABLE(badge_slug TEXT, badge_name TEXT, badge_icon TEXT, xp_earned INTEGER)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_profile RECORD;
  v_badge RECORD;
  v_workout_count INTEGER;
  v_months_active INTEGER;
BEGIN
  -- Get user stats
  SELECT total_checkins, current_streak, longest_streak, face_enrolled, created_at
  INTO v_profile
  FROM profiles WHERE id = p_user_id;

  -- Count completed workouts
  SELECT COUNT(*) INTO v_workout_count
  FROM workout_sessions
  WHERE user_id = p_user_id AND completed_at IS NOT NULL;

  -- Months active
  v_months_active := EXTRACT(MONTH FROM AGE(NOW(), v_profile.created_at))
    + EXTRACT(YEAR FROM AGE(NOW(), v_profile.created_at)) * 12;

  -- Check each badge
  FOR v_badge IN
    SELECT b.* FROM badges b
    WHERE NOT EXISTS (
      SELECT 1 FROM user_badges ub WHERE ub.user_id = p_user_id AND ub.badge_id = b.id
    )
  LOOP
    IF (v_badge.requirement_type = 'checkin_count' AND v_profile.total_checkins >= v_badge.requirement_value)
    OR (v_badge.requirement_type = 'streak_days' AND v_profile.longest_streak >= v_badge.requirement_value)
    OR (v_badge.requirement_type = 'workout_count' AND v_workout_count >= v_badge.requirement_value)
    OR (v_badge.requirement_type = 'months_active' AND v_months_active >= v_badge.requirement_value)
    OR (v_badge.requirement_type = 'first_action' AND v_badge.slug = 'first_facial' AND v_profile.face_enrolled)
    THEN
      -- Award badge
      INSERT INTO user_badges (user_id, badge_id) VALUES (p_user_id, v_badge.id)
      ON CONFLICT DO NOTHING;

      -- Add XP
      UPDATE profiles SET xp = COALESCE(xp, 0) + v_badge.xp_reward WHERE id = p_user_id;

      -- Update level (every 100 XP = 1 level)
      UPDATE profiles SET level = GREATEST(1, (COALESCE(xp, 0) + v_badge.xp_reward) / 100 + 1) WHERE id = p_user_id;

      RETURN QUERY SELECT v_badge.slug, v_badge.name, v_badge.icon, v_badge.xp_reward;
    END IF;
  END LOOP;
END;
$$;

-- ============================================================================
-- 4. RLS policies
-- ============================================================================

ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;

-- Badges are readable by all authenticated users
CREATE POLICY "badges_select" ON badges FOR SELECT TO authenticated USING (true);

-- Users can see their own earned badges
CREATE POLICY "user_badges_select" ON user_badges FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Staff can see all user badges
CREATE POLICY "user_badges_staff_select" ON user_badges FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('receptionist', 'manager', 'owner', 'admin')));

-- System inserts via function (SECURITY DEFINER)
CREATE POLICY "user_badges_insert" ON user_badges FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 5. Indexes
-- ============================================================================

CREATE INDEX idx_user_badges_user ON user_badges(user_id);
CREATE INDEX idx_user_badges_badge ON user_badges(badge_id);
CREATE INDEX idx_badges_category ON badges(category);

-- ============================================================================
-- 6. Inactivity nudge function
-- ============================================================================

-- Function to create inactivity nudge notifications
CREATE OR REPLACE FUNCTION create_inactivity_nudges()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_count INTEGER := 0;
  v_user RECORD;
BEGIN
  FOR v_user IN
    SELECT p.id, p.full_name, p.last_checkin_at,
      EXTRACT(DAY FROM NOW() - p.last_checkin_at)::INTEGER AS days_inactive
    FROM profiles p
    JOIN subscriptions s ON s.user_id = p.id AND s.status = 'active'
    WHERE p.role = 'student'
      AND p.last_checkin_at IS NOT NULL
      AND p.last_checkin_at < NOW() - INTERVAL '3 days'
      -- Don't send if we already sent a nudge in the last 3 days
      AND NOT EXISTS (
        SELECT 1 FROM notifications n
        WHERE n.user_id = p.id AND n.type = 'inactivity_nudge'
        AND n.created_at > NOW() - INTERVAL '3 days'
      )
  LOOP
    INSERT INTO notifications (user_id, title, body, type, data, sent_via)
    VALUES (
      v_user.id,
      CASE
        WHEN v_user.days_inactive >= 14 THEN 'Sentimos sua falta!'
        WHEN v_user.days_inactive >= 7 THEN 'Já faz uma semana...'
        WHEN v_user.days_inactive >= 5 THEN 'Bora treinar?'
        ELSE 'Não perca o ritmo!'
      END,
      CASE
        WHEN v_user.days_inactive >= 14 THEN 'Faz ' || v_user.days_inactive || ' dias que você não treina. Sua sequência zerou, mas nunca é tarde para recomeçar!'
        WHEN v_user.days_inactive >= 7 THEN 'Já se passaram ' || v_user.days_inactive || ' dias sem treinar. Volte e reconquiste sua sequência!'
        WHEN v_user.days_inactive >= 5 THEN 'Você está a ' || v_user.days_inactive || ' dias sem treinar. Que tal uma sessão hoje?'
        ELSE 'Faz ' || v_user.days_inactive || ' dias que você não aparece. Mantenha a consistência!'
      END,
      'inactivity_nudge',
      jsonb_build_object('days_inactive', v_user.days_inactive),
      ARRAY['push']
    );
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

-- Cron job: run inactivity nudges daily at 10:00 AM
SELECT cron.schedule(
  'inactivity-nudges',
  '0 10 * * *',
  $$SELECT create_inactivity_nudges()$$
);
