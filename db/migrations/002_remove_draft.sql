-- ============================================================
-- 002_remove_draft.sql
-- Product decision: a saved job is immediately published. Remove DRAFT.
--
-- Run once against an existing recruitment database:
--   psql -d recruitment -f db/migrations/002_remove_draft.sql
-- New databases use db/schema.sql directly.
-- ============================================================

BEGIN;

-- Existing drafts become published, with a publication timestamp.
UPDATE job
SET status = 'PUBLISHED',
    published_at = COALESCE(published_at, created_at, now())
WHERE status = 'DRAFT';

-- Constraints referencing the old enum value must be rebuilt around the new
-- enum type.
ALTER TABLE job DROP CONSTRAINT IF EXISTS job_published_at_chk;
ALTER TABLE job DROP CONSTRAINT IF EXISTS job_closed_at_chk;
ALTER TABLE job ALTER COLUMN status DROP DEFAULT;

CREATE TYPE job_status_new AS ENUM ('PUBLISHED', 'CLOSED', 'REMOVED');
ALTER TABLE job
    ALTER COLUMN status TYPE job_status_new
    USING (status::text::job_status_new);

DROP TYPE job_status;
ALTER TYPE job_status_new RENAME TO job_status;

ALTER TABLE job ALTER COLUMN status SET DEFAULT 'PUBLISHED';

ALTER TABLE job ADD CONSTRAINT job_published_at_chk
    CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL);
ALTER TABLE job ADD CONSTRAINT job_closed_at_chk
    CHECK (status NOT IN ('CLOSED', 'REMOVED') OR closed_at IS NOT NULL);

COMMIT;
