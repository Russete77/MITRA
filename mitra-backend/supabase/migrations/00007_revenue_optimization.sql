-- ============================================================================
-- MITRA — Migration 00007: Revenue Optimization
-- Smart Upsell, Occupancy Prediction, Churn Campaigns
-- ============================================================================

-- ============================================================================
-- 1. Occupancy Prediction (Historical Averages by Hour/Day)
-- ============================================================================

-- Materialized view: average occupancy by hour and day of week
CREATE MATERIALIZED VIEW IF NOT EXISTS occupancy_predictions AS
SELECT
  ci.gym_id,
  g.name AS gym_name,
  EXTRACT(DOW FROM ci.checked_in_at)::INTEGER AS day_of_week,
  EXTRACT(HOUR FROM ci.checked_in_at)::INTEGER AS hour,
  COUNT(*)::INTEGER AS total_checkins,
  COUNT(DISTINCT ci.checked_in_at::DATE)::INTEGER AS total_days,
  ROUND(COUNT(*)::NUMERIC / NULLIF(COUNT(DISTINCT ci.checked_in_at::DATE), 0), 1)::NUMERIC AS avg_checkins,
  PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY daily_counts.daily_count)::INTEGER AS peak_estimate
FROM check_ins ci
JOIN gyms g ON g.id = ci.gym_id
WHERE ci.checked_in_at >= NOW() - INTERVAL '90 days'
GROUP BY ci.gym_id, g.name, EXTRACT(DOW FROM ci.checked_in_at), EXTRACT(HOUR FROM ci.checked_in_at);

-- Can't use PERCENTILE_CONT with simple GROUP BY on raw rows easily.
-- Let's use a simpler approach:

DROP MATERIALIZED VIEW IF EXISTS occupancy_predictions;

CREATE MATERIALIZED VIEW occupancy_predictions AS
WITH daily_hourly AS (
  SELECT
    ci.gym_id,
    ci.checked_in_at::DATE AS checkin_date,
    EXTRACT(DOW FROM ci.checked_in_at)::INTEGER AS day_of_week,
    EXTRACT(HOUR FROM ci.checked_in_at)::INTEGER AS hour,
    COUNT(*) AS checkin_count
  FROM check_ins ci
  WHERE ci.checked_in_at >= NOW() - INTERVAL '90 days'
  GROUP BY ci.gym_id, ci.checked_in_at::DATE, EXTRACT(DOW FROM ci.checked_in_at), EXTRACT(HOUR FROM ci.checked_in_at)
)
SELECT
  dh.gym_id,
  g.name AS gym_name,
  dh.day_of_week,
  dh.hour,
  COUNT(DISTINCT dh.checkin_date)::INTEGER AS sample_days,
  ROUND(AVG(dh.checkin_count), 1)::NUMERIC AS avg_checkins,
  MAX(dh.checkin_count)::INTEGER AS peak_checkins,
  ROUND(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY dh.checkin_count), 0)::INTEGER AS p75_checkins
FROM daily_hourly dh
JOIN gyms g ON g.id = dh.gym_id
GROUP BY dh.gym_id, g.name, dh.day_of_week, dh.hour;

CREATE UNIQUE INDEX ON occupancy_predictions (gym_id, day_of_week, hour);

-- Refresh daily at 05:00
SELECT cron.schedule(
  'refresh-occupancy-predictions',
  '0 5 * * *',
  $$REFRESH MATERIALIZED VIEW CONCURRENTLY occupancy_predictions$$
);

-- ============================================================================
-- 2. Smart Upsell Tracking
-- ============================================================================

-- Track upsell suggestions shown and conversions
CREATE TABLE IF NOT EXISTS upsell_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  upsell_type TEXT NOT NULL, -- 'multi_gym', 'special_classes', 'plan_upgrade'
  current_plan_id UUID REFERENCES plans(id),
  suggested_plan_id UUID REFERENCES plans(id),
  action TEXT NOT NULL DEFAULT 'shown', -- 'shown', 'clicked', 'converted', 'dismissed'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_upsell_user ON upsell_events(user_id);
CREATE INDEX idx_upsell_type_action ON upsell_events(upsell_type, action);

-- RLS
ALTER TABLE upsell_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "upsell_own" ON upsell_events FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "upsell_insert" ON upsell_events FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 3. Function: Get Upsell Recommendations for a User
-- ============================================================================

CREATE OR REPLACE FUNCTION get_upsell_recommendations(p_user_id UUID)
RETURNS TABLE(
  upsell_type TEXT,
  reason TEXT,
  suggested_plan_id UUID,
  suggested_plan_name TEXT,
  suggested_plan_price NUMERIC,
  current_plan_price NUMERIC,
  price_diff NUMERIC
)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_sub RECORD;
  v_checkins_30d INTEGER;
  v_multi_gym_attempts INTEGER;
BEGIN
  -- Get active subscription
  SELECT s.*, p.slug AS plan_slug, p.price, p.multi_gym_access, p.special_classes
  INTO v_sub
  FROM subscriptions s
  JOIN plans p ON p.id = s.plan_id
  WHERE s.user_id = p_user_id AND s.status = 'active'
  LIMIT 1;

  IF v_sub IS NULL THEN RETURN; END IF;

  -- Count check-ins last 30 days
  SELECT COUNT(*) INTO v_checkins_30d
  FROM check_ins
  WHERE user_id = p_user_id AND checked_in_at >= NOW() - INTERVAL '30 days';

  -- 1. Multi-gym upsell: user on single-gym plan + high frequency
  IF NOT v_sub.multi_gym_access AND v_checkins_30d >= 15 THEN
    RETURN QUERY
    SELECT
      'multi_gym'::TEXT,
      'Você treina ' || v_checkins_30d || 'x/mês! Com o plano Total, acesse qualquer unidade.'::TEXT,
      tp.id,
      tp.name,
      tp.price,
      v_sub.price,
      tp.price - v_sub.price
    FROM plans tp
    WHERE tp.multi_gym_access = true AND tp.is_active = true
    ORDER BY tp.price ASC
    LIMIT 1;
  END IF;

  -- 2. Special classes upsell: user booked or attempted class booking
  IF NOT v_sub.special_classes THEN
    DECLARE v_class_interest BOOLEAN;
    BEGIN
      SELECT EXISTS(
        SELECT 1 FROM class_bookings cb WHERE cb.user_id = p_user_id
        AND cb.booked_at >= NOW() - INTERVAL '30 days'
      ) INTO v_class_interest;

      IF v_class_interest THEN
        RETURN QUERY
        SELECT
          'special_classes'::TEXT,
          'Você está interessado em aulas! Faça upgrade para acessar todas as aulas em grupo.'::TEXT,
          tp.id,
          tp.name,
          tp.price,
          v_sub.price,
          tp.price - v_sub.price
        FROM plans tp
        WHERE tp.special_classes = true AND tp.is_active = true
        ORDER BY tp.price ASC
        LIMIT 1;
      END IF;
    END;
  END IF;

  -- 3. High frequency upsell: user training > 20x/month on basic plan
  IF v_sub.plan_slug = 'basic' AND v_checkins_30d >= 20 THEN
    RETURN QUERY
    SELECT
      'plan_upgrade'::TEXT,
      'Você é muito dedicado! Com ' || v_checkins_30d || ' treinos/mês, o plano Premium tem mais benefícios.'::TEXT,
      tp.id,
      tp.name,
      tp.price,
      v_sub.price,
      tp.price - v_sub.price
    FROM plans tp
    WHERE tp.price > v_sub.price AND tp.is_active = true
    ORDER BY tp.price ASC
    LIMIT 1;
  END IF;
END;
$$;

-- ============================================================================
-- 4. Churn Campaign Tracking
-- ============================================================================

CREATE TABLE IF NOT EXISTS churn_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('auto_risk_score', 'manual', 'inactivity')),
  risk_score_min INTEGER DEFAULT 0,
  risk_score_max INTEGER DEFAULT 100,
  message_title TEXT NOT NULL,
  message_body TEXT NOT NULL,
  offer_type TEXT, -- 'discount', 'free_days', 'personal_trainer', null
  offer_value TEXT, -- '20%', '7 dias', etc.
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
  sent_count INTEGER DEFAULT 0,
  converted_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES profiles(id)
);

CREATE TABLE IF NOT EXISTS churn_campaign_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES churn_campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  risk_score INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'opened', 'converted', 'ignored')),
  sent_at TIMESTAMPTZ,
  opened_at TIMESTAMPTZ,
  converted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, user_id)
);

CREATE INDEX idx_churn_campaigns_status ON churn_campaigns(status);
CREATE INDEX idx_churn_targets_campaign ON churn_campaign_targets(campaign_id);
CREATE INDEX idx_churn_targets_user ON churn_campaign_targets(user_id);
CREATE INDEX idx_churn_targets_status ON churn_campaign_targets(status);

-- RLS
ALTER TABLE churn_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE churn_campaign_targets ENABLE ROW LEVEL SECURITY;

-- Staff only
CREATE POLICY "churn_campaigns_staff" ON churn_campaigns FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'owner', 'admin')));

CREATE POLICY "churn_targets_staff" ON churn_campaign_targets FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'owner', 'admin')));

-- ============================================================================
-- 5. Function: Auto-populate campaign targets from churn risk scores
-- ============================================================================

CREATE OR REPLACE FUNCTION populate_campaign_targets(p_campaign_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_campaign RECORD;
  v_count INTEGER;
BEGIN
  SELECT * INTO v_campaign FROM churn_campaigns WHERE id = p_campaign_id;
  IF v_campaign IS NULL THEN RETURN 0; END IF;

  INSERT INTO churn_campaign_targets (campaign_id, user_id, risk_score)
  SELECT p_campaign_id, crs.user_id, crs.churn_score
  FROM churn_risk_scores crs
  WHERE crs.churn_score >= v_campaign.risk_score_min
    AND crs.churn_score <= v_campaign.risk_score_max
    AND crs.subscription_status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM churn_campaign_targets ct
      WHERE ct.campaign_id = p_campaign_id AND ct.user_id = crs.user_id
    )
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE churn_campaigns SET sent_count = sent_count + v_count WHERE id = p_campaign_id;
  RETURN v_count;
END;
$$;
