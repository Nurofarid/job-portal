// Job posting and response reports for an employer's company.
// These queries show GROUP BY, aggregate functions, FILTER and subqueries.
import { Router } from 'express';
import { query } from '../db.js';
import { asyncRoute } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use('/reports', requireAuth, requireRole('employer'));

// GET /api/reports/summary — headline numbers for my company
router.get('/reports/summary', asyncRoute(async (req, res) => {
  const { rows: [summary] } = await query(
    `SELECT COUNT(DISTINCT j.job_id)                                        AS jobs_posted,
            COUNT(DISTINCT j.job_id) FILTER (WHERE j.status = 'open')       AS open_jobs,
            COUNT(a.application_id)                                         AS applications,
            COUNT(a.application_id) FILTER (WHERE a.status = 'hired')       AS hired,
            COUNT(a.application_id) FILTER (WHERE a.status = 'rejected')    AS rejected,
            ROUND(COUNT(a.application_id)::numeric / NULLIF(COUNT(DISTINCT j.job_id), 0), 2) AS avg_applications_per_job,
            -- average number of days from applying to being hired
            (SELECT ROUND(AVG(EXTRACT(EPOCH FROM (h.changed_at - a2.applied_at)) / 86400)::numeric, 1)
             FROM application_status_history h
             JOIN applications a2 ON a2.application_id = h.application_id
             JOIN jobs j2         ON j2.job_id         = a2.job_id
             WHERE h.new_status = 'hired' AND j2.company_id = $1)            AS avg_days_to_hire,
            (SELECT COUNT(*) FROM interviews i
             JOIN applications a3 ON a3.application_id = i.application_id
             JOIN jobs j3         ON j3.job_id         = a3.job_id
             WHERE j3.company_id = $1 AND i.status = 'scheduled')           AS upcoming_interviews
     FROM jobs j
     LEFT JOIN applications a ON a.job_id = j.job_id
     WHERE j.company_id = $1`,
    [req.user.companyId],
  );
  res.json(summary);
}));

// GET /api/reports/jobs — one row per job with responses per status
router.get('/reports/jobs', asyncRoute(async (req, res) => {
  const { rows } = await query(
    `SELECT j.job_id, j.title, j.status, j.created_at,
            COUNT(a.application_id)                                           AS total,
            COUNT(a.application_id) FILTER (WHERE a.status = 'submitted')     AS submitted,
            COUNT(a.application_id) FILTER (WHERE a.status = 'under_review')  AS under_review,
            COUNT(a.application_id) FILTER (WHERE a.status = 'interview')     AS interview,
            COUNT(a.application_id) FILTER (WHERE a.status = 'offered')       AS offered,
            COUNT(a.application_id) FILTER (WHERE a.status = 'hired')         AS hired,
            COUNT(a.application_id) FILTER (WHERE a.status = 'rejected')      AS rejected,
            COUNT(a.application_id) FILTER (WHERE a.status = 'withdrawn')     AS withdrawn,
            MAX(a.applied_at)                                                 AS last_application
     FROM jobs j
     LEFT JOIN applications a ON a.job_id = j.job_id
     WHERE j.company_id = $1
     GROUP BY j.job_id
     ORDER BY total DESC, j.created_at DESC`,
    [req.user.companyId],
  );
  res.json(rows);
}));

// GET /api/reports/status — applications per status (statuses with 0 are included)
router.get('/reports/status', asyncRoute(async (req, res) => {
  const { rows } = await query(
    `SELECT st.status, st.label, COUNT(a.application_id) AS count
     FROM application_statuses st
     LEFT JOIN (applications a JOIN jobs j ON j.job_id = a.job_id AND j.company_id = $1)
            ON a.status = st.status
     GROUP BY st.status, st.label, st.sort_order
     ORDER BY st.sort_order`,
    [req.user.companyId],
  );
  res.json(rows);
}));

// GET /api/reports/skills — skills my jobs ask for, and how many applicants have them
router.get('/reports/skills', asyncRoute(async (req, res) => {
  const { rows } = await query(
    `SELECT s.name,
            COUNT(DISTINCT js.job_id) AS jobs_requiring,
            (SELECT COUNT(DISTINCT a.seeker_id)
             FROM applications a
             JOIN jobs j          ON j.job_id = a.job_id AND j.company_id = $1
             JOIN seeker_skills ss ON ss.seeker_id = a.seeker_id AND ss.skill_id = s.skill_id) AS applicants_with_skill
     FROM skills s
     JOIN job_skills js ON js.skill_id = s.skill_id
     JOIN jobs j        ON j.job_id    = js.job_id AND j.company_id = $1
     GROUP BY s.skill_id, s.name
     ORDER BY jobs_requiring DESC, s.name`,
    [req.user.companyId],
  );
  res.json(rows);
}));

export default router;
