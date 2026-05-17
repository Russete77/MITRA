    -- ============================================================================
-- MITRA — Migration 00008: Scale Infrastructure
-- Partitioning, Job Queue, Multi-tenancy, Performance
-- ============================================================================

-- ============================================================================
-- 1. Job Queue for Async Operations
-- ============================================================================
-- Instead of fire-and-forget HTTP calls for notifications, use a persistent queue

CREATE TABLE IF NOT EXISTS job_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL, -- 'push_notification', 'email', 'webhook', 'badge_check', 'streak_update'
  payload JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'retry')),
  priority INTEGER NOT NULL DEFAULT 5, -- 1=highest, 10=lowest
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  error_message TEXT,
  scheduled_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_job_queue_pending ON job_queue(status, priority, scheduled_at)
  WHERE status IN ('pending', 'retry');
CREATE INDEX idx_job_queue_type ON job_queue(job_type, status);

-- RLS: only service role can access
ALTER TABLE job_queue ENABLE ROW LEVEL SECURITY;
-- No policies = only service role (bypasses RLS) can access

-- Function to enqueue a job
CREATE OR REPLACE FUNCTION enqueue_job(
  p_job_type TEXT,
  p_payload JSONB,
  p_priority INTEGER DEFAULT 5,
  p_scheduled_at TIMESTAMPTZ DEFAULT NOW()
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO job_queue (job_type, payload, priority, scheduled_at)
  VALUES (p_job_type, p_payload, p_priority, p_scheduled_at)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Function to claim next job (atomic, prevents double-processing)
CREATE OR REPLACE FUNCTION claim_next_job(p_job_types TEXT[] DEFAULT NULL)
RETURNS TABLE(
  id UUID,
  job_type TEXT,
  payload JSONB,
  attempts INTEGER
)
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  UPDATE job_queue jq
  SET status = 'processing', started_at = NOW(), attempts = jq.attempts + 1
  WHERE jq.id = (
    SELECT jq2.id FROM job_queue jq2
    WHERE jq2.status IN ('pending', 'retry')
      AND jq2.scheduled_at <= NOW()
      AND (p_job_types IS NULL OR jq2.job_type = ANY(p_job_types))
    ORDER BY jq2.priority ASC, jq2.scheduled_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING jq.id, jq.job_type, jq.payload, jq.attempts;
END;
$$;

-- Function to complete a job
CREATE OR REPLACE FUNCTION complete_job(p_job_id UUID, p_success BOOLEAN, p_error TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_job RECORD;
BEGIN
  SELECT * INTO v_job FROM job_queue WHERE id = p_job_id;
  IF v_job IS NULL THEN RETURN; END IF;

  IF p_success THEN
    UPDATE job_queue SET status = 'completed', completed_at = NOW() WHERE id = p_job_id;
  ELSE
    IF v_job.attempts >= v_job.max_attempts THEN
      UPDATE job_queue SET status = 'failed', error_message = p_error, completed_at = NOW() WHERE id = p_job_id;
    ELSE
      -- Exponential backoff: 30s, 2min, 8min
      UPDATE job_queue
      SET status = 'retry',
          error_message = p_error,
          scheduled_at = NOW() + (POWER(2, v_job.attempts) * INTERVAL '30 seconds')
      WHERE id = p_job_id;
    END IF;
  END IF;
END;
$$;

-- Cleanup old completed jobs (keep 7 days)
CREATE OR REPLACE FUNCTION cleanup_old_jobs()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  DELETE FROM job_queue
  WHERE status IN ('completed', 'failed')
    AND completed_at < NOW() - INTERVAL '7 days';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Cron: cleanup old jobs daily at 03:00
SELECT cron.schedule(
  'cleanup-old-jobs',
  '0 3 * * *',
  $$SELECT cleanup_old_jobs()$$
);

-- ============================================================================
-- 2. Checkin Archive Table (for old data)
-- ============================================================================
-- Instead of partitioning existing table (breaking change), create archive + policy

CREATE TABLE IF NOT EXISTS checkins_archive (
  LIKE check_ins INCLUDING ALL
);

-- Function to archive old check-ins (> 1 year)
CREATE OR REPLACE FUNCTION archive_old_checkins()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  WITH moved AS (
    DELETE FROM check_ins
    WHERE checked_in_at < NOW() - INTERVAL '1 year'
    RETURNING *
  )
  INSERT INTO checkins_archive SELECT * FROM moved;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Cron: archive monthly on 1st at 02:00
SELECT cron.schedule(
  'archive-old-checkins',
  '0 2 1 * *',
  $$SELECT archive_old_checkins()$$
);

-- RLS for archive
ALTER TABLE checkins_archive ENABLE ROW LEVEL SECURITY;
CREATE POLICY "checkins_archive_own" ON checkins_archive FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ============================================================================
-- 3. Events Partitioning Prep (archive pattern)
-- ============================================================================

CREATE TABLE IF NOT EXISTS events_archive (
  LIKE events INCLUDING ALL
);

CREATE OR REPLACE FUNCTION archive_old_events()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  WITH moved AS (
    DELETE FROM events
    WHERE created_at < NOW() - INTERVAL '6 months'
    RETURNING *
  )
  INSERT INTO events_archive SELECT * FROM moved;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

SELECT cron.schedule(
  'archive-old-events',
  '0 2 1 * *',
  $$SELECT archive_old_events()$$
);

ALTER TABLE events_archive ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_archive_staff" ON events_archive FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'owner', 'admin')));

-- ============================================================================
-- 4. Multi-tenancy: Ensure org_id filtering
-- ============================================================================

-- Add org_id to tables that lack it for proper data isolation
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);
ALTER TABLE job_queue ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id);

-- Auto-populate org_id on notifications from user's profile
CREATE OR REPLACE FUNCTION set_notification_org_id()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NEW.organization_id IS NULL THEN
    SELECT organization_id INTO NEW.organization_id
    FROM profiles WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notification_org_id
  BEFORE INSERT ON notifications
  FOR EACH ROW
  EXECUTE FUNCTION set_notification_org_id();

-- ============================================================================
-- 5. Performance: Additional Composite Indexes
-- ============================================================================

-- Composite index for check-in queries by user + date range (most common query)
CREATE INDEX IF NOT EXISTS idx_checkins_user_date ON check_ins(user_id, checked_in_at DESC);

-- Composite index for subscription lookups
CREATE INDEX IF NOT EXISTS idx_subs_user_status ON subscriptions(user_id, status);

-- Composite index for payment queries
CREATE INDEX IF NOT EXISTS idx_payments_user_status ON payments(user_id, status);

-- Index for job queue scheduled processing
CREATE INDEX IF NOT EXISTS idx_job_queue_scheduled ON job_queue(scheduled_at)
  WHERE status IN ('pending', 'retry');

-- Partial index for active subscriptions (very common join)
CREATE INDEX IF NOT EXISTS idx_subs_active ON subscriptions(user_id)
  WHERE status = 'active';

-- ============================================================================
-- 6. Database Statistics & Monitoring View
-- ============================================================================

CREATE OR REPLACE VIEW db_health_stats AS
SELECT
  (SELECT COUNT(*) FROM profiles WHERE role = 'student') AS total_students,
  (SELECT COUNT(*) FROM subscriptions WHERE status = 'active') AS active_subscriptions,
  (SELECT COUNT(*) FROM check_ins WHERE checked_in_at >= NOW() - INTERVAL '24 hours') AS checkins_24h,
  (SELECT COUNT(*) FROM job_queue WHERE status = 'pending') AS pending_jobs,
  (SELECT COUNT(*) FROM job_queue WHERE status = 'failed') AS failed_jobs,
  (SELECT COUNT(*) FROM notifications WHERE read_at IS NULL) AS unread_notifications,
  (SELECT pg_database_size(current_database())) AS db_size_bytes;
