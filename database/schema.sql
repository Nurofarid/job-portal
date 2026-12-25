-- =====================================================================
-- Job Portal and Recruitment Management System — database schema
-- AUCA · Databases · Nurofarid Kukanbekova
-- PostgreSQL 14+ (tested on 16 and 18)
--
-- The design is in Third Normal Form (3NF):
--   * every table has a primary key and atomic columns         (1NF)
--   * no column depends on only part of a composite key        (2NF)
--   * no column depends on another non-key column              (3NF)
--     e.g. company name lives only in `companies`, never in `jobs`.
-- =====================================================================

SET client_min_messages = warning;

DROP TABLE IF EXISTS interviews, application_status_history, applications,
    status_transitions, application_statuses, resumes, job_skills, jobs,
    seeker_skills, skills, categories, job_seekers, employers, companies, users
    CASCADE;
DROP FUNCTION IF EXISTS check_status_transition() CASCADE;

-- ---------------------------------------------------------------------
-- 1. Accounts. Every person who logs in is a user with one role.
-- ---------------------------------------------------------------------
CREATE TABLE users (
    user_id       SERIAL       PRIMARY KEY,
    email         VARCHAR(255) NOT NULL,
    password_hash TEXT         NOT NULL,
    role          VARCHAR(20)  NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_users_email  UNIQUE (email),
    CONSTRAINT chk_users_email CHECK (email = lower(email) AND email LIKE '%_@_%._%'),
    CONSTRAINT chk_users_role  CHECK (role IN ('job_seeker', 'employer'))
);

-- ---------------------------------------------------------------------
-- 2. Companies and the employers (recruiters) who work for them.
--    One company can have many employer accounts (1:N).
-- ---------------------------------------------------------------------
CREATE TABLE companies (
    company_id  SERIAL       PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    industry    VARCHAR(100),
    city        VARCHAR(100),
    website     VARCHAR(255),
    description TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_companies_name UNIQUE (name)
);

CREATE TABLE employers (
    user_id    INTEGER      PRIMARY KEY REFERENCES users (user_id) ON DELETE CASCADE,
    company_id INTEGER      NOT NULL REFERENCES companies (company_id) ON DELETE CASCADE,
    full_name  VARCHAR(100) NOT NULL,
    position   VARCHAR(100),
    -- lets `jobs` check that the poster really works for the job's company
    CONSTRAINT uq_employers_user_company UNIQUE (user_id, company_id)
);

-- ---------------------------------------------------------------------
-- 3. Job seeker profiles (1:1 with users) and their skills (M:N).
-- ---------------------------------------------------------------------
CREATE TABLE job_seekers (
    user_id          INTEGER      PRIMARY KEY REFERENCES users (user_id) ON DELETE CASCADE,
    first_name       VARCHAR(50)  NOT NULL,
    last_name        VARCHAR(50)  NOT NULL,
    phone            VARCHAR(30),
    city             VARCHAR(100),
    headline         VARCHAR(150),
    about            TEXT,
    education        VARCHAR(150),
    experience_years INTEGER      NOT NULL DEFAULT 0,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_seeker_experience CHECK (experience_years BETWEEN 0 AND 60)
);

CREATE TABLE skills (
    skill_id SERIAL      PRIMARY KEY,
    name     VARCHAR(50) NOT NULL,
    CONSTRAINT uq_skills_name UNIQUE (name)
);

CREATE TABLE seeker_skills (
    seeker_id INTEGER NOT NULL REFERENCES job_seekers (user_id) ON DELETE CASCADE,
    skill_id  INTEGER NOT NULL REFERENCES skills (skill_id) ON DELETE CASCADE,
    PRIMARY KEY (seeker_id, skill_id)
);

-- ---------------------------------------------------------------------
-- 4. Job postings, their categories and required skills.
-- ---------------------------------------------------------------------
CREATE TABLE categories (
    category_id SERIAL      PRIMARY KEY,
    name        VARCHAR(80) NOT NULL,
    CONSTRAINT uq_categories_name UNIQUE (name)
);

CREATE TABLE jobs (
    job_id              SERIAL        PRIMARY KEY,
    company_id          INTEGER       NOT NULL,
    posted_by           INTEGER       NOT NULL,
    category_id         INTEGER       NOT NULL REFERENCES categories (category_id),
    title               VARCHAR(150)  NOT NULL,
    description         TEXT          NOT NULL,
    city                VARCHAR(100)  NOT NULL,
    employment_type     VARCHAR(20)   NOT NULL,
    work_mode           VARCHAR(20)   NOT NULL DEFAULT 'onsite',
    salary_min          NUMERIC(10,2),
    salary_max          NUMERIC(10,2),
    experience_required INTEGER       NOT NULL DEFAULT 0,
    status              VARCHAR(10)   NOT NULL DEFAULT 'open',
    deadline            DATE,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT fk_jobs_company FOREIGN KEY (company_id)
        REFERENCES companies (company_id) ON DELETE CASCADE,
    -- composite FK: the employer who posts must belong to this company
    CONSTRAINT fk_jobs_poster_company FOREIGN KEY (posted_by, company_id)
        REFERENCES employers (user_id, company_id),
    CONSTRAINT chk_jobs_type   CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'internship')),
    CONSTRAINT chk_jobs_mode   CHECK (work_mode IN ('onsite', 'remote', 'hybrid')),
    CONSTRAINT chk_jobs_status CHECK (status IN ('open', 'closed')),
    CONSTRAINT chk_jobs_salary CHECK (
        (salary_min IS NULL OR salary_min >= 0) AND
        (salary_max IS NULL OR salary_max >= 0) AND
        (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min)),
    CONSTRAINT chk_jobs_experience CHECK (experience_required BETWEEN 0 AND 60)
);

CREATE TABLE job_skills (
    job_id   INTEGER NOT NULL REFERENCES jobs (job_id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills (skill_id) ON DELETE CASCADE,
    PRIMARY KEY (job_id, skill_id)
);

-- ---------------------------------------------------------------------
-- 5. Resumes. The PDF file itself is stored in the database (BYTEA),
--    so uploads work with the real database and nothing lives on disk.
-- ---------------------------------------------------------------------
CREATE TABLE resumes (
    resume_id     SERIAL       PRIMARY KEY,
    seeker_id     INTEGER      NOT NULL REFERENCES job_seekers (user_id) ON DELETE CASCADE,
    title         VARCHAR(100) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type     VARCHAR(100) NOT NULL,
    size_bytes    INTEGER      NOT NULL,
    file_data     BYTEA        NOT NULL,
    uploaded_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_resumes_type CHECK (mime_type = 'application/pdf'),
    CONSTRAINT chk_resumes_size CHECK (size_bytes > 0 AND size_bytes <= 5242880),  -- max 5 MB
    -- lets `applications` check that the resume belongs to the applicant
    CONSTRAINT uq_resumes_id_seeker UNIQUE (resume_id, seeker_id)
);

-- ---------------------------------------------------------------------
-- 6. Application statuses and the allowed moves between them.
--    Lookup tables instead of hard-coded text: easy to change, and the
--    database itself rejects a status that does not exist.
-- ---------------------------------------------------------------------
CREATE TABLE application_statuses (
    status     VARCHAR(20) PRIMARY KEY,
    label      VARCHAR(50) NOT NULL,
    sort_order INTEGER     NOT NULL UNIQUE,
    is_final   BOOLEAN     NOT NULL DEFAULT false
);

CREATE TABLE status_transitions (
    from_status VARCHAR(20) NOT NULL REFERENCES application_statuses (status),
    to_status   VARCHAR(20) NOT NULL REFERENCES application_statuses (status),
    PRIMARY KEY (from_status, to_status),
    CONSTRAINT chk_transition_changes CHECK (from_status <> to_status)
);

-- ---------------------------------------------------------------------
-- 7. Applications: the M:N link between job seekers and jobs.
-- ---------------------------------------------------------------------
CREATE TABLE applications (
    application_id SERIAL      PRIMARY KEY,
    job_id         INTEGER     NOT NULL REFERENCES jobs (job_id) ON DELETE CASCADE,
    seeker_id      INTEGER     NOT NULL REFERENCES job_seekers (user_id) ON DELETE CASCADE,
    resume_id      INTEGER     NOT NULL,
    cover_letter   TEXT,
    status         VARCHAR(20) NOT NULL DEFAULT 'submitted' REFERENCES application_statuses (status),
    applied_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- business rule: a candidate can apply to the same vacancy only once
    CONSTRAINT uq_one_application_per_job UNIQUE (job_id, seeker_id),
    -- composite FK: the attached resume must belong to this candidate
    CONSTRAINT fk_applications_resume_owner FOREIGN KEY (resume_id, seeker_id)
        REFERENCES resumes (resume_id, seeker_id)
);

-- Trigger: the database itself refuses a status change that is not listed
-- in status_transitions (e.g. 'hired' -> 'submitted'), even if someone
-- runs an UPDATE directly in psql.
CREATE FUNCTION check_status_transition() RETURNS trigger AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status AND NOT EXISTS (
        SELECT 1 FROM status_transitions
        WHERE from_status = OLD.status AND to_status = NEW.status
    ) THEN
        RAISE EXCEPTION 'Status change from "%" to "%" is not allowed', OLD.status, NEW.status
            USING ERRCODE = 'check_violation', CONSTRAINT = 'chk_status_transition';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_applications_status_transition
    BEFORE UPDATE OF status ON applications
    FOR EACH ROW EXECUTE FUNCTION check_status_transition();

-- every status change is kept here, so the full history is never lost
CREATE TABLE application_status_history (
    history_id     SERIAL      PRIMARY KEY,
    application_id INTEGER     NOT NULL REFERENCES applications (application_id) ON DELETE CASCADE,
    old_status     VARCHAR(20) REFERENCES application_statuses (status),   -- NULL = first entry
    new_status     VARCHAR(20) NOT NULL REFERENCES application_statuses (status),
    changed_by     INTEGER     NOT NULL REFERENCES users (user_id),
    note           TEXT,
    changed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_history_changes CHECK (old_status IS DISTINCT FROM new_status)
);

-- ---------------------------------------------------------------------
-- 8. Interviews scheduled for an application (1:N).
-- ---------------------------------------------------------------------
CREATE TABLE interviews (
    interview_id     SERIAL       PRIMARY KEY,
    application_id   INTEGER      NOT NULL REFERENCES applications (application_id) ON DELETE CASCADE,
    scheduled_at     TIMESTAMPTZ  NOT NULL,
    duration_minutes INTEGER      NOT NULL DEFAULT 60,
    mode             VARCHAR(10)  NOT NULL,
    location         VARCHAR(255),
    interviewer_name VARCHAR(100),
    status           VARCHAR(10)  NOT NULL DEFAULT 'scheduled',
    feedback         TEXT,
    rating           SMALLINT,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_interviews_duration CHECK (duration_minutes BETWEEN 15 AND 480),
    CONSTRAINT chk_interviews_mode     CHECK (mode IN ('online', 'onsite', 'phone')),
    CONSTRAINT chk_interviews_status   CHECK (status IN ('scheduled', 'completed', 'cancelled')),
    CONSTRAINT chk_interviews_rating   CHECK (rating IS NULL OR rating BETWEEN 1 AND 5)
);

-- ---------------------------------------------------------------------
-- 9. Indexes on foreign keys and search columns (PostgreSQL indexes
--    primary keys and UNIQUE columns automatically, but not FKs).
-- ---------------------------------------------------------------------
CREATE INDEX idx_employers_company     ON employers (company_id);
CREATE INDEX idx_jobs_company          ON jobs (company_id);
CREATE INDEX idx_jobs_category         ON jobs (category_id);
CREATE INDEX idx_jobs_status_created   ON jobs (status, created_at DESC);
CREATE INDEX idx_job_skills_skill      ON job_skills (skill_id);
CREATE INDEX idx_seeker_skills_skill   ON seeker_skills (skill_id);
CREATE INDEX idx_resumes_seeker        ON resumes (seeker_id);
CREATE INDEX idx_applications_seeker   ON applications (seeker_id);
CREATE INDEX idx_applications_status   ON applications (status);
CREATE INDEX idx_history_application   ON application_status_history (application_id, changed_at);
CREATE INDEX idx_interviews_application ON interviews (application_id);

-- ---------------------------------------------------------------------
-- 10. Reference data the application needs to work.
-- ---------------------------------------------------------------------
INSERT INTO application_statuses (status, label, sort_order, is_final) VALUES
    ('submitted',    'Submitted',    1, false),
    ('under_review', 'Under review', 2, false),
    ('interview',    'Interview',    3, false),
    ('offered',      'Offered',      4, false),
    ('hired',        'Hired',        5, true),
    ('rejected',     'Rejected',     6, true),
    ('withdrawn',    'Withdrawn',    7, true);

INSERT INTO status_transitions (from_status, to_status) VALUES
    ('submitted',    'under_review'), ('submitted',    'rejected'), ('submitted',    'withdrawn'),
    ('under_review', 'interview'),    ('under_review', 'rejected'), ('under_review', 'withdrawn'),
    ('interview',    'offered'),      ('interview',    'rejected'), ('interview',    'withdrawn'),
    ('offered',      'hired'),        ('offered',      'rejected'), ('offered',      'withdrawn');

INSERT INTO categories (name) VALUES
    ('Software Development'), ('Data & Analytics'), ('Design'), ('Marketing'),
    ('Finance & Accounting'), ('Sales'), ('Education'), ('Customer Support');

INSERT INTO skills (name) VALUES
    ('JavaScript'), ('TypeScript'), ('React'), ('Node.js'), ('Python'), ('SQL'),
    ('PostgreSQL'), ('Java'), ('C#'), ('Docker'), ('Git'), ('Figma'),
    ('Excel'), ('Power BI'), ('English'), ('Russian'), ('Communication'), ('SEO');
