-- ============================================================
-- 003_expected_salary.sql
-- Adds the seeker's expected monthly salary range for rule-based job match.
--
-- Run once against an existing recruitment database:
--   psql -d recruitment -f db/migrations/003_expected_salary.sql
-- New databases use db/schema.sql directly.
-- ============================================================

BEGIN;

ALTER TABLE seeker_profile ADD COLUMN expected_salary_min INTEGER;
ALTER TABLE seeker_profile ADD COLUMN expected_salary_max INTEGER;

ALTER TABLE seeker_profile ADD CONSTRAINT seeker_expected_salary_chk CHECK (
    (expected_salary_min IS NULL AND expected_salary_max IS NULL)
    OR (
        expected_salary_min IS NOT NULL
        AND expected_salary_max IS NOT NULL
        AND expected_salary_min >= 0
        AND expected_salary_max >= expected_salary_min
    )
);

COMMIT;
