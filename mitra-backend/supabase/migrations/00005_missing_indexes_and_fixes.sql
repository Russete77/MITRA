-- Migration: 00005_missing_indexes_and_fixes
-- Description: Add missing indexes identified in audit, churn risk materialized view, and cron refresh job
-- Created: 2026-03-13

-- ============================================================================
-- 1. Missing Indexes
-- ============================================================================

-- Missing index on plans.organization_id
CREATE INDEX IF NOT EXISTS idx_plans_org ON plans(organization_id);

-- Missing index on subscription_changes.subscription_id
CREATE INDEX IF NOT EXISTS idx_sub_changes_sub ON subscription_changes(subscription_id);

-- Index for workout_template_exercises lookup
CREATE INDEX IF NOT EXISTS idx_wte_exercise ON workout_template_exercises(exercise_id);

-- Index for user_workout_plans active lookup
CREATE INDEX IF NOT EXISTS idx_uwp_active ON user_workout_plans(user_id, is_active) WHERE is_active = true;

-- Index for equipment maintenance scheduling
CREATE INDEX IF NOT EXISTS idx_equipment_maintenance ON equipment(next_maintenance) WHERE status = 'active';

-- Partial index for unread notifications (common query pattern)
CREATE INDEX IF NOT EXISTS idx_notifications_unread_user ON notifications(user_id) WHERE read_at IS NULL;

-- ============================================================================
-- 2. Materialized View for Churn Risk Scoring
-- ============================================================================

-- Materialized view for churn prediction (refresh via cron)
CREATE MATERIALIZED VIEW IF NOT EXISTS churn_risk_scores AS
SELECT
  p.id as user_id,
  p.full_name,
  s.status as subscription_status,
  p.current_streak,
  p.total_checkins,
  p.last_checkin_at,
  EXTRACT(days FROM NOW() - COALESCE(p.last_checkin_at, p.created_at))::integer as days_since_last_checkin,
  LEAST(100, GREATEST(0,
    CASE WHEN EXTRACT(days FROM NOW() - COALESCE(p.last_checkin_at, p.created_at)) > 14 THEN 40 ELSE 0 END +
    CASE WHEN EXTRACT(days FROM NOW() - COALESCE(p.last_checkin_at, p.created_at)) > 7 THEN 20 ELSE 0 END +
    CASE WHEN p.current_streak = 0 THEN 15 ELSE 0 END +
    CASE WHEN EXISTS(SELECT 1 FROM payments pay WHERE pay.user_id = p.id AND pay.status = 'overdue') THEN 25 ELSE 0 END
  ))::integer as churn_score
FROM profiles p
JOIN subscriptions s ON s.user_id = p.id AND s.status = 'active'
WHERE p.role = 'student';

-- Index on the materialized view
CREATE UNIQUE INDEX IF NOT EXISTS idx_churn_risk_user ON churn_risk_scores(user_id);
CREATE INDEX IF NOT EXISTS idx_churn_risk_score ON churn_risk_scores(churn_score DESC);

-- ============================================================================
-- 3. Cron Job to Refresh Materialized View Daily
-- ============================================================================

-- Refresh churn scores daily at 06:00
SELECT cron.schedule('refresh-churn-scores', '0 6 * * *',
  $$REFRESH MATERIALIZED VIEW CONCURRENTLY churn_risk_scores$$
);
