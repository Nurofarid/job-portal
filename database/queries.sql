-- =====================================================================
-- Key SQL of the Job Portal, one example per requirement.
-- The backend (server/src/routes/*.js) runs the same queries.
-- Run after schema.sql and seed.sql:   psql -d job_portal -f database/queries.sql
-- =====================================================================

-- 1. JOIN: open jobs with company and category (job search page)
SELECT j.job_id, j.title, c.name AS company, cat.name AS category,
       j.city, j.employment_type, j.salary_min, j.salary_max
FROM jobs j
JOIN companies  c   ON c.company_id    = j.company_id
JOIN categories cat ON cat.category_id = j.category_id
WHERE j.status = 'open'
ORDER BY j.created_at DESC;

-- 2. Search and filter: keyword + city + minimum salary + required skill
SELECT j.job_id, j.title, c.name AS company, j.city, j.salary_max
FROM jobs j
JOIN companies c ON c.company_id = j.company_id
WHERE j.status = 'open'
  AND (j.title ILIKE '%developer%' OR j.description ILIKE '%developer%')
  AND j.city = 'Bishkek'
  AND j.salary_max >= 800
  AND EXISTS (SELECT 1 FROM job_skills js JOIN skills s ON s.skill_id = js.skill_id
              WHERE js.job_id = j.job_id AND s.name = 'React');

-- 3. STRING_AGG: each job with its required skills in one row
SELECT j.title, STRING_AGG(s.name, ', ' ORDER BY s.name) AS skills
FROM jobs j
JOIN job_skills js ON js.job_id  = j.job_id
JOIN skills     s  ON s.skill_id = js.skill_id
GROUP BY j.job_id, j.title
ORDER BY j.job_id;

-- 4. Employer review: all candidates for one job (job_id = 1)
SELECT a.application_id, s.first_name || ' ' || s.last_name AS candidate,
       s.experience_years, r.title AS resume, st.label AS status, a.applied_at
FROM applications a
JOIN job_seekers          s  ON s.user_id    = a.seeker_id
JOIN resumes              r  ON r.resume_id  = a.resume_id
JOIN application_statuses st ON st.status    = a.status
WHERE a.job_id = 1
ORDER BY a.applied_at;

-- 5. GROUP BY + aggregates + FILTER: job posting and response report per company
SELECT c.name AS company,
       COUNT(DISTINCT j.job_id)                                     AS jobs_posted,
       COUNT(DISTINCT j.job_id) FILTER (WHERE j.status = 'open')    AS open_jobs,
       COUNT(a.application_id)                                      AS applications,
       COUNT(a.application_id) FILTER (WHERE a.status = 'hired')    AS hired,
       ROUND(COUNT(a.application_id)::numeric
             / NULLIF(COUNT(DISTINCT j.job_id), 0), 2)              AS avg_applications_per_job
FROM companies c
LEFT JOIN jobs         j ON j.company_id = c.company_id
LEFT JOIN applications a ON a.job_id     = j.job_id
GROUP BY c.company_id, c.name
ORDER BY applications DESC;

-- 6. Applications per status (response report), including statuses with 0
SELECT st.label AS status, COUNT(a.application_id) AS applications
FROM application_statuses st
LEFT JOIN applications a ON a.status = st.status
GROUP BY st.status, st.label, st.sort_order
ORDER BY st.sort_order;

-- 7. HAVING: jobs that received 2 or more applications
SELECT j.title, COUNT(*) AS applications
FROM jobs j
JOIN applications a ON a.job_id = j.job_id
GROUP BY j.job_id, j.title
HAVING COUNT(*) >= 2;

-- 8. Subquery with NOT EXISTS: open jobs nobody has applied to yet
SELECT j.job_id, j.title
FROM jobs j
WHERE j.status = 'open'
  AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.job_id);

-- 9. Scalar subquery: jobs paying more than the average maximum salary
SELECT title, salary_max
FROM jobs
WHERE salary_max > (SELECT AVG(salary_max) FROM jobs)
ORDER BY salary_max DESC;

-- 10. Subquery in FROM: candidates who match at least 2 required skills of job 1
SELECT s.first_name, s.last_name, m.matching_skills
FROM (SELECT ss.seeker_id, COUNT(*) AS matching_skills
      FROM seeker_skills ss
      JOIN job_skills js ON js.skill_id = ss.skill_id AND js.job_id = 1
      GROUP BY ss.seeker_id) AS m
JOIN job_seekers s ON s.user_id = m.seeker_id
WHERE m.matching_skills >= 2
ORDER BY m.matching_skills DESC;

-- 11. Full history of one application (application_id = 3)
SELECT h.changed_at, COALESCE(h.old_status, '-') AS from_status, h.new_status AS to_status,
       u.email AS changed_by, h.note
FROM application_status_history h
JOIN users u ON u.user_id = h.changed_by
WHERE h.application_id = 3
ORDER BY h.changed_at;

-- 12. Average time to hire, in days
SELECT ROUND(AVG(EXTRACT(EPOCH FROM (h.changed_at - a.applied_at)) / 86400), 1) AS avg_days_to_hire
FROM applications a
JOIN application_status_history h ON h.application_id = a.application_id
WHERE h.new_status = 'hired';

-- 13. Upcoming interviews with candidate and job
SELECT i.scheduled_at, i.mode, s.first_name || ' ' || s.last_name AS candidate, j.title
FROM interviews i
JOIN applications a ON a.application_id = i.application_id
JOIN job_seekers  s ON s.user_id        = a.seeker_id
JOIN jobs         j ON j.job_id         = a.job_id
WHERE i.status = 'scheduled'
ORDER BY i.scheduled_at;

-- 13a. CTE + window function: rank each company's jobs by number of applications
WITH job_counts AS (
    SELECT j.company_id, j.title, COUNT(a.application_id) AS applications
    FROM jobs j
    LEFT JOIN applications a ON a.job_id = j.job_id
    GROUP BY j.job_id
)
SELECT c.name AS company, jc.title, jc.applications,
       RANK() OVER (PARTITION BY jc.company_id ORDER BY jc.applications DESC) AS rank_in_company
FROM job_counts jc
JOIN companies c ON c.company_id = jc.company_id
ORDER BY c.name, rank_in_company;

-- 13b. CASE: label every job by its salary level
SELECT title, salary_max,
       CASE WHEN salary_max IS NULL  THEN 'Not specified'
            WHEN salary_max >= 2000  THEN 'High'
            WHEN salary_max >= 1000  THEN 'Medium'
            ELSE 'Entry' END AS salary_level
FROM jobs
ORDER BY salary_max DESC NULLS LAST;

-- 14. TRANSACTION: submit an application = 2 inserts that must both succeed
--     (Timur applies to job 4 with his resume 6)
BEGIN;
INSERT INTO applications (job_id, seeker_id, resume_id, cover_letter)
VALUES (4, 9, 6, 'I would like to start my career in data.');
INSERT INTO application_status_history (application_id, old_status, new_status, changed_by, note)
VALUES (currval(pg_get_serial_sequence('applications', 'application_id')),
        NULL, 'submitted', 9, 'Application submitted');
COMMIT;

-- 15. Duplicate application is rejected by UNIQUE (job_id, seeker_id)
--     EXPECTED ERROR: duplicate key value violates unique constraint "uq_one_application_per_job"
INSERT INTO applications (job_id, seeker_id, resume_id) VALUES (4, 9, 6);

-- 16. TRANSACTION: change status + write history, checked against status_transitions
--     (the employer moves application 2 from 'submitted' to 'under_review')
BEGIN;
SELECT status FROM applications WHERE application_id = 2 FOR UPDATE;   -- lock the row
SELECT 1 FROM status_transitions WHERE from_status = 'submitted' AND to_status = 'under_review';
UPDATE applications SET status = 'under_review', updated_at = now() WHERE application_id = 2;
INSERT INTO application_status_history (application_id, old_status, new_status, changed_by, note)
VALUES (2, 'submitted', 'under_review', 1, 'Shortlisted');
COMMIT;

-- 17. TRANSACTION with ROLLBACK: a failing step cancels the whole thing
BEGIN;
UPDATE applications SET status = 'under_review', updated_at = now() WHERE application_id = 8;   -- works
-- EXPECTED ERROR: 'approved' is not in application_statuses (foreign key)
INSERT INTO application_status_history (application_id, old_status, new_status, changed_by)
VALUES (8, 'submitted', 'approved', 2);
ROLLBACK;
SELECT application_id, status FROM applications WHERE application_id = 8;   -- still 'submitted'

-- 18. Constraint checks
-- EXPECTED ERROR: salary_max smaller than salary_min (chk_jobs_salary)
INSERT INTO jobs (company_id, posted_by, category_id, title, description, city, employment_type, salary_min, salary_max)
VALUES (1, 1, 1, 'Bad salary', 'test', 'Bishkek', 'full_time', 2000, 1000);
-- EXPECTED ERROR: employer 2 works for company 2, not company 1 (fk_jobs_poster_company)
INSERT INTO jobs (company_id, posted_by, category_id, title, description, city, employment_type)
VALUES (1, 2, 1, 'Wrong company', 'test', 'Bishkek', 'full_time');
-- EXPECTED ERROR: resume 1 belongs to Aibek, not Timur (fk_applications_resume_owner)
INSERT INTO applications (job_id, seeker_id, resume_id) VALUES (7, 9, 1);
-- EXPECTED ERROR: the trigger refuses a status jump that is not in status_transitions
UPDATE applications SET status = 'hired' WHERE application_id = 8;   -- submitted -> hired
