-- ============================================================
-- DSC5003 Online Recruitment Platform - PostgreSQL 16 schema
-- MVP: CRUD + simplified application/review loop; no interview, chat, or email
-- Run this file once on an empty database.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

-- ------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------
CREATE TYPE user_role AS ENUM ('SEEKER', 'COMPANY', 'ADMIN');
CREATE TYPE user_status AS ENUM ('ACTIVE', 'DISABLED');
CREATE TYPE company_status AS ENUM ('ACTIVE', 'DISABLED');
CREATE TYPE job_status AS ENUM ('PUBLISHED', 'CLOSED', 'REMOVED');
CREATE TYPE job_type AS ENUM ('FULL_TIME', 'PART_TIME', 'INTERNSHIP', 'CONTRACT');
CREATE TYPE experience_level AS ENUM ('ANY', 'FRESH_GRAD', 'LT_1', 'Y1_3', 'Y3_5', 'Y5_10', 'GT_10');
CREATE TYPE education_level AS ENUM ('ANY', 'COLLEGE', 'BACHELOR', 'MASTER', 'PHD');
CREATE TYPE company_size AS ENUM ('LT_20', 'S20_99', 'S100_499', 'S500_999', 'S1000_PLUS');
CREATE TYPE application_status AS ENUM ('SUBMITTED', 'VIEWED', 'PASSED', 'REJECTED');
CREATE TYPE notification_type AS ENUM ('APPLICATION_RECEIVED', 'APPLICATION_STATUS_CHANGED');

-- ------------------------------------------------------------
-- Dictionaries
-- ------------------------------------------------------------
CREATE TABLE industry (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE city (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    code        VARCHAR(20) NOT NULL UNIQUE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE skill (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Accounts
-- ------------------------------------------------------------
CREATE TABLE user_account (
    id               BIGSERIAL PRIMARY KEY,
    email            VARCHAR(255),
    phone            VARCHAR(32),
    password_hash    VARCHAR(255) NOT NULL,
    role             user_role NOT NULL,
    status           user_status NOT NULL DEFAULT 'ACTIVE',
    session_version  INTEGER NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT user_contact_chk CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE UNIQUE INDEX uq_user_email_lower
    ON user_account (lower(email))
    WHERE email IS NOT NULL;

CREATE UNIQUE INDEX uq_user_phone
    ON user_account (phone)
    WHERE phone IS NOT NULL;

-- ------------------------------------------------------------
-- Seeker profile and resume sections
-- ------------------------------------------------------------
CREATE TABLE seeker_profile (
    user_id         BIGINT PRIMARY KEY REFERENCES user_account(id) ON DELETE CASCADE,
    full_name       VARCHAR(100),
    phone           VARCHAR(32),
    city_id         BIGINT REFERENCES city(id) ON DELETE RESTRICT,
    education_level education_level NOT NULL DEFAULT 'ANY',
    work_years      NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (work_years >= 0),
    expected_salary_min INTEGER,
    expected_salary_max INTEGER,
    self_intro      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT seeker_expected_salary_chk CHECK (
        (expected_salary_min IS NULL AND expected_salary_max IS NULL)
        OR (
            expected_salary_min IS NOT NULL
            AND expected_salary_max IS NOT NULL
            AND expected_salary_min >= 0
            AND expected_salary_max >= expected_salary_min
        )
    )
);

CREATE TABLE seeker_education (
    id          BIGSERIAL PRIMARY KEY,
    seeker_id   BIGINT NOT NULL REFERENCES seeker_profile(user_id) ON DELETE CASCADE,
    school      VARCHAR(200) NOT NULL,
    major       VARCHAR(200),
    degree      education_level NOT NULL DEFAULT 'BACHELOR',
    start_date  DATE NOT NULL,
    end_date    DATE,
    description TEXT,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT seeker_education_date_chk CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE seeker_experience (
    id              BIGSERIAL PRIMARY KEY,
    seeker_id       BIGINT NOT NULL REFERENCES seeker_profile(user_id) ON DELETE CASCADE,
    company_name    VARCHAR(200) NOT NULL,
    position        VARCHAR(200) NOT NULL,
    start_date      DATE NOT NULL,
    end_date        DATE,
    description     TEXT,
    is_internship   BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT seeker_experience_date_chk CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE seeker_skill (
    seeker_id   BIGINT NOT NULL REFERENCES seeker_profile(user_id) ON DELETE CASCADE,
    skill_id    BIGINT NOT NULL REFERENCES skill(id) ON DELETE RESTRICT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (seeker_id, skill_id)
);

-- ------------------------------------------------------------
-- Companies and jobs
-- ------------------------------------------------------------
CREATE TABLE company (
    id              BIGSERIAL PRIMARY KEY,
    owner_user_id   BIGINT NOT NULL UNIQUE REFERENCES user_account(id) ON DELETE RESTRICT,
    name            VARCHAR(200) NOT NULL,
    logo_url        TEXT,
    industry_id     BIGINT NOT NULL REFERENCES industry(id) ON DELETE RESTRICT,
    city_id         BIGINT NOT NULL REFERENCES city(id) ON DELETE RESTRICT,
    size_code       company_size NOT NULL,
    website         VARCHAR(255),
    description     TEXT,
    status          company_status NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT company_name_city_uq UNIQUE (name, city_id)
);

CREATE TABLE job (
    id                BIGSERIAL PRIMARY KEY,
    company_id        BIGINT NOT NULL REFERENCES company(id) ON DELETE RESTRICT,
    title             VARCHAR(200) NOT NULL,
    city_id           BIGINT NOT NULL REFERENCES city(id) ON DELETE RESTRICT,
    salary_min        INTEGER NOT NULL CHECK (salary_min >= 0),
    salary_max        INTEGER NOT NULL,
    job_type          job_type NOT NULL,
    experience_level  experience_level NOT NULL DEFAULT 'ANY',
    education_level   education_level NOT NULL DEFAULT 'ANY',
    description       TEXT NOT NULL,
    requirements      TEXT,
    status            job_status NOT NULL DEFAULT 'PUBLISHED',
    published_at      TIMESTAMPTZ,
    closed_at         TIMESTAMPTZ,
    search_text       TEXT GENERATED ALWAYS AS (
                          coalesce(title, '') || ' ' ||
                          coalesce(description, '') || ' ' ||
                          coalesce(requirements, '')
                      ) STORED,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT job_salary_chk CHECK (salary_max >= salary_min),
    CONSTRAINT job_published_at_chk CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL),
    CONSTRAINT job_closed_at_chk CHECK (status NOT IN ('CLOSED', 'REMOVED') OR closed_at IS NOT NULL),
    CONSTRAINT job_closed_after_published_chk CHECK (
        closed_at IS NULL OR published_at IS NULL OR closed_at >= published_at
    )
);

-- ------------------------------------------------------------
-- Applications and notifications
-- ------------------------------------------------------------
CREATE TABLE application (
    id               BIGSERIAL PRIMARY KEY,
    job_id           BIGINT NOT NULL REFERENCES job(id) ON DELETE RESTRICT,
    seeker_id        BIGINT NOT NULL REFERENCES seeker_profile(user_id) ON DELETE RESTRICT,
    resume_snapshot  JSONB NOT NULL,
    status           application_status NOT NULL DEFAULT 'SUBMITTED',
    review_note      TEXT,
    applied_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    viewed_at        TIMESTAMPTZ,
    reviewed_at      TIMESTAMPTZ,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT application_job_seeker_uq UNIQUE (job_id, seeker_id),
    CONSTRAINT application_snapshot_object_chk CHECK (jsonb_typeof(resume_snapshot) = 'object'),
    CONSTRAINT application_status_time_chk CHECK (
        (status = 'SUBMITTED' AND viewed_at IS NULL AND reviewed_at IS NULL)
        OR (status = 'VIEWED' AND viewed_at IS NOT NULL AND reviewed_at IS NULL)
        OR (status IN ('PASSED', 'REJECTED') AND viewed_at IS NOT NULL AND reviewed_at IS NOT NULL)
    ),
    CONSTRAINT application_time_order_chk CHECK (
        (viewed_at IS NULL OR viewed_at >= applied_at)
        AND (reviewed_at IS NULL OR (viewed_at IS NOT NULL AND reviewed_at >= viewed_at))
    )
);

CREATE TABLE application_status_history (
    id              BIGSERIAL PRIMARY KEY,
    application_id  BIGINT NOT NULL REFERENCES application(id) ON DELETE CASCADE,
    from_status     application_status,
    to_status       application_status NOT NULL,
    changed_by      BIGINT NOT NULL REFERENCES user_account(id) ON DELETE RESTRICT,
    note            TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notification (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES user_account(id) ON DELETE CASCADE,
    type          notification_type NOT NULL,
    title         VARCHAR(200) NOT NULL,
    body          TEXT,
    link_url      TEXT,
    related_type  VARCHAR(50),
    related_id    BIGINT,
    is_read       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Admin audit log (P1)
-- ------------------------------------------------------------
CREATE TABLE admin_audit_log (
    id           BIGSERIAL PRIMARY KEY,
    admin_id     BIGINT NOT NULL REFERENCES user_account(id) ON DELETE RESTRICT,
    action       VARCHAR(50) NOT NULL,
    target_type  VARCHAR(50) NOT NULL,
    target_id    BIGINT,
    detail       JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Indexes
-- ------------------------------------------------------------
CREATE INDEX idx_company_status        ON company (status);
CREATE INDEX idx_company_industry_city ON company (industry_id, city_id);
CREATE INDEX idx_company_city          ON company (city_id);
CREATE INDEX idx_company_name_trgm     ON company USING GIN (name gin_trgm_ops);

CREATE INDEX idx_job_status_published  ON job (status, published_at DESC);
CREATE INDEX idx_job_city_status       ON job (city_id, status);
CREATE INDEX idx_job_company_status    ON job (company_id, status);
CREATE INDEX idx_job_salary_max        ON job (salary_max);
CREATE INDEX idx_job_search_trgm       ON job USING GIN (search_text gin_trgm_ops);

CREATE INDEX idx_user_role_status      ON user_account (role, status);
CREATE INDEX idx_seeker_profile_city   ON seeker_profile (city_id);
CREATE UNIQUE INDEX uq_company_name_city_lower ON company (lower(name), city_id);

CREATE INDEX idx_application_job_status ON application (job_id, status, applied_at DESC);
CREATE INDEX idx_application_seeker     ON application (seeker_id, applied_at DESC);
CREATE INDEX idx_application_history    ON application_status_history (application_id, created_at);

CREATE UNIQUE INDEX uq_notification_user_post
    ON notification (user_id, related_type, related_id, type)
    WHERE related_type IS NOT NULL AND related_id IS NOT NULL;
CREATE INDEX idx_notification_user_read ON notification (user_id, is_read, created_at DESC);
CREATE INDEX idx_notification_user_created ON notification (user_id, created_at DESC);
CREATE INDEX idx_notification_unread    ON notification (user_id, created_at DESC) WHERE is_read = FALSE;

CREATE INDEX idx_seeker_education      ON seeker_education (seeker_id, sort_order);
CREATE INDEX idx_seeker_experience     ON seeker_experience (seeker_id, sort_order);
CREATE INDEX idx_seeker_skill_skill    ON seeker_skill (skill_id, seeker_id);

CREATE INDEX idx_admin_audit_admin     ON admin_audit_log (admin_id, created_at DESC);
CREATE INDEX idx_admin_audit_target    ON admin_audit_log (target_type, target_id);

-- ------------------------------------------------------------
-- updated_at trigger
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_user_account_updated_at
    BEFORE UPDATE ON user_account
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_seeker_profile_updated_at
    BEFORE UPDATE ON seeker_profile
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_company_updated_at
    BEFORE UPDATE ON company
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_job_updated_at
    BEFORE UPDATE ON job
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_application_updated_at
    BEFORE UPDATE ON application
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION prevent_application_snapshot_change()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.resume_snapshot IS DISTINCT FROM OLD.resume_snapshot THEN
        RAISE EXCEPTION 'resume_snapshot is immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_application_snapshot_immutable
    BEFORE UPDATE ON application
    FOR EACH ROW EXECUTE FUNCTION prevent_application_snapshot_change();

CREATE OR REPLACE FUNCTION prevent_application_history_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'application_status_history is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_application_history_append_only
    BEFORE UPDATE OR DELETE ON application_status_history
    FOR EACH ROW EXECUTE FUNCTION prevent_application_history_mutation();

COMMIT;
