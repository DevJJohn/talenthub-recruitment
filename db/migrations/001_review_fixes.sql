-- Apply review fixes to an existing MVP database.
BEGIN;

ALTER TABLE job DROP CONSTRAINT IF EXISTS job_closed_at_chk;
ALTER TABLE job ADD CONSTRAINT job_closed_at_chk
    CHECK (status NOT IN ('CLOSED', 'REMOVED') OR closed_at IS NOT NULL);
ALTER TABLE job DROP CONSTRAINT IF EXISTS job_closed_after_published_chk;
ALTER TABLE job ADD CONSTRAINT job_closed_after_published_chk
    CHECK (closed_at IS NULL OR published_at IS NULL OR closed_at >= published_at);

ALTER TABLE application DROP CONSTRAINT IF EXISTS application_snapshot_object_chk;
ALTER TABLE application ADD CONSTRAINT application_snapshot_object_chk
    CHECK (jsonb_typeof(resume_snapshot) = 'object');
ALTER TABLE application DROP CONSTRAINT IF EXISTS application_status_time_chk;
ALTER TABLE application ADD CONSTRAINT application_status_time_chk CHECK (
    (status = 'SUBMITTED' AND viewed_at IS NULL AND reviewed_at IS NULL)
    OR (status = 'VIEWED' AND viewed_at IS NOT NULL AND reviewed_at IS NULL)
    OR (status IN ('PASSED', 'REJECTED') AND viewed_at IS NOT NULL AND reviewed_at IS NOT NULL)
);
ALTER TABLE application DROP CONSTRAINT IF EXISTS application_time_order_chk;
ALTER TABLE application ADD CONSTRAINT application_time_order_chk CHECK (
    (viewed_at IS NULL OR viewed_at >= applied_at)
    AND (reviewed_at IS NULL OR (viewed_at IS NOT NULL AND reviewed_at >= viewed_at))
);

CREATE INDEX IF NOT EXISTS idx_user_role_status ON user_account (role, status);
CREATE INDEX IF NOT EXISTS idx_seeker_profile_city ON seeker_profile (city_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_company_name_city_lower ON company (lower(name), city_id);
CREATE INDEX IF NOT EXISTS idx_notification_user_created ON notification (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_application_snapshot_change()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.resume_snapshot IS DISTINCT FROM OLD.resume_snapshot THEN
        RAISE EXCEPTION 'resume_snapshot is immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_application_snapshot_immutable ON application;
CREATE TRIGGER trg_application_snapshot_immutable
    BEFORE UPDATE ON application
    FOR EACH ROW EXECUTE FUNCTION prevent_application_snapshot_change();

CREATE OR REPLACE FUNCTION prevent_application_history_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'application_status_history is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_application_history_append_only ON application_status_history;
CREATE TRIGGER trg_application_history_append_only
    BEFORE UPDATE OR DELETE ON application_status_history
    FOR EACH ROW EXECUTE FUNCTION prevent_application_history_mutation();

COMMIT;
