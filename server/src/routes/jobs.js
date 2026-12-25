// Job search (public) and job management (employers).
import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { asyncRoute, HttpError } from '../errors.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { clean, oneOf, requireFields, toIdList, toInt, toNumber } from '../validate.js';

const router = Router();
const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'internship'];
const WORK_MODES = ['onsite', 'remote', 'hybrid'];

// Columns shared by the job list and the job details
const JOB_SELECT = `
  SELECT j.job_id, j.title, j.description, j.city, j.employment_type, j.work_mode,
         j.salary_min, j.salary_max, j.experience_required, j.status, j.deadline, j.created_at,
         c.company_id, c.name AS company_name, c.industry AS company_industry,
         cat.category_id, cat.name AS category_name,
         COALESCE((SELECT json_agg(json_build_object('skill_id', s.skill_id, 'name', s.name) ORDER BY s.name)
                   FROM job_skills js JOIN skills s ON s.skill_id = js.skill_id
                   WHERE js.job_id = j.job_id), '[]') AS skills,
         (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.job_id) AS applications_count
  FROM jobs j
  JOIN companies  c   ON c.company_id    = j.company_id
  JOIN categories cat ON cat.category_id = j.category_id`;

// GET /api/jobs?q=&city=&category_id=&employment_type=&work_mode=&salary_min=&skill_id=&company_id=&sort=
// Builds the WHERE clause from the filters that were filled in. Values are
// always passed as $1, $2 ... parameters, never pasted into the SQL text.
router.get('/jobs', asyncRoute(async (req, res) => {
  const f = req.query;
  const where = [`j.status = 'open'`, `(j.deadline IS NULL OR j.deadline >= CURRENT_DATE)`];
  const params = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replaceAll('?', `$${params.length}`)); };

  if (clean(f.q)) add(`(j.title ILIKE ? OR j.description ILIKE ? OR c.name ILIKE ?)`, `%${clean(f.q)}%`);
  if (clean(f.city)) add(`j.city ILIKE ?`, clean(f.city));
  if (clean(f.category_id)) add(`j.category_id = ?`, toInt(f.category_id, 'Category'));
  if (clean(f.employment_type)) add(`j.employment_type = ?`, oneOf(f.employment_type, EMPLOYMENT_TYPES, 'Employment type'));
  if (clean(f.work_mode)) add(`j.work_mode = ?`, oneOf(f.work_mode, WORK_MODES, 'Work mode'));
  if (clean(f.salary_min)) add(`COALESCE(j.salary_max, j.salary_min) >= ?`, toNumber(f.salary_min, 'Salary'));
  if (clean(f.max_experience)) add(`j.experience_required <= ?`, toInt(f.max_experience, 'Experience', { min: 0 }));
  if (clean(f.company_id)) add(`j.company_id = ?`, toInt(f.company_id, 'Company'));
  if (clean(f.skill_id)) {
    add(`EXISTS (SELECT 1 FROM job_skills js WHERE js.job_id = j.job_id AND js.skill_id = ?)`, toInt(f.skill_id, 'Skill'));
  }

  const order = f.sort === 'salary'
    ? 'COALESCE(j.salary_max, j.salary_min) DESC NULLS LAST, j.created_at DESC'
    : 'j.created_at DESC';
  const { rows } = await query(`${JOB_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 100`, params);
  res.json(rows);
}));

// GET /api/jobs/:id — details; for a logged-in seeker also "my application"
router.get('/jobs/:id', optionalAuth, asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Job id', { optional: false });
  const { rows: [job] } = await query(`${JOB_SELECT} WHERE j.job_id = $1`, [id]);
  if (!job) throw new HttpError(404, 'Job not found.');
  const { rows: [company] } = await query(
    'SELECT website, city, description FROM companies WHERE company_id = $1', [job.company_id],
  );
  job.company = company;
  job.my_application = null;
  if (req.user?.role === 'job_seeker') {
    const { rows: [mine] } = await query(
      `SELECT a.application_id, a.status, st.label AS status_label, a.applied_at
       FROM applications a JOIN application_statuses st ON st.status = a.status
       WHERE a.job_id = $1 AND a.seeker_id = $2`,
      [id, req.user.userId],
    );
    job.my_application = mine || null;
  }
  res.json(job);
}));

// POST /api/jobs — an employer posts a job for their company (job + skills in one transaction)
router.post('/jobs', requireAuth, requireRole('employer'), asyncRoute(async (req, res) => {
  const b = req.body;
  requireFields(b, ['title', 'description', 'city', 'category_id', 'employment_type']);
  const skillIds = toIdList(b.skill_ids, 'Skills');
  const salaryMin = toNumber(b.salary_min, 'Minimum salary');
  const salaryMax = toNumber(b.salary_max, 'Maximum salary');
  if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) {
    throw new HttpError(400, 'Maximum salary must be greater than or equal to minimum salary.');
  }
  const deadline = clean(b.deadline);
  if (deadline && deadline < new Date().toISOString().slice(0, 10)) {
    throw new HttpError(400, 'The deadline cannot be in the past.');
  }

  const jobId = await withTransaction(async (client) => {
    const { rows: [job] } = await client.query(
      `INSERT INTO jobs (company_id, posted_by, category_id, title, description, city, employment_type,
                         work_mode, salary_min, salary_max, experience_required, deadline)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING job_id`,
      [req.user.companyId, req.user.userId, toInt(b.category_id, 'Category', { optional: false }),
        clean(b.title), clean(b.description), clean(b.city),
        oneOf(b.employment_type, EMPLOYMENT_TYPES, 'Employment type'),
        oneOf(b.work_mode, WORK_MODES, 'Work mode', 'onsite'),
        salaryMin, salaryMax, toInt(b.experience_required, 'Experience', { min: 0, max: 60 }) ?? 0, deadline],
    );
    if (skillIds.length) {
      await client.query(
        'INSERT INTO job_skills (job_id, skill_id) SELECT $1, unnest($2::int[])',
        [job.job_id, skillIds],
      );
    }
    return job.job_id;
  });
  const { rows: [job] } = await query(`${JOB_SELECT} WHERE j.job_id = $1`, [jobId]);
  res.status(201).json(job);
}));

// PATCH /api/jobs/:id/status — open or close a job of my company
router.patch('/jobs/:id/status', requireAuth, requireRole('employer'), asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Job id', { optional: false });
  const status = oneOf(req.body.status, ['open', 'closed'], 'Status');
  const { rows: [job] } = await query(
    'UPDATE jobs SET status = $1 WHERE job_id = $2 AND company_id = $3 RETURNING job_id, status',
    [status, id, req.user.companyId],
  );
  if (!job) throw new HttpError(404, 'Job not found in your company.');
  res.json(job);
}));

// GET /api/employer/jobs — all jobs of my company with application counts per status
router.get('/employer/jobs', requireAuth, requireRole('employer'), asyncRoute(async (req, res) => {
  const { rows } = await query(
    `SELECT j.job_id, j.title, j.city, j.employment_type, j.status, j.deadline, j.created_at,
            e.full_name AS posted_by_name,
            COUNT(a.application_id)                                        AS total,
            COUNT(a.application_id) FILTER (WHERE a.status = 'submitted')  AS new_count,
            COUNT(a.application_id) FILTER (WHERE a.status IN ('under_review', 'interview', 'offered')) AS in_progress,
            COUNT(a.application_id) FILTER (WHERE a.status = 'hired')      AS hired,
            COUNT(a.application_id) FILTER (WHERE a.status = 'rejected')   AS rejected
     FROM jobs j
     JOIN employers e ON e.user_id = j.posted_by
     LEFT JOIN applications a ON a.job_id = j.job_id
     WHERE j.company_id = $1
     GROUP BY j.job_id, e.full_name
     ORDER BY j.created_at DESC`,
    [req.user.companyId],
  );
  res.json(rows);
}));

// GET /api/employer/jobs/:id/applications — candidates for one job of my company
router.get('/employer/jobs/:id/applications', requireAuth, requireRole('employer'), asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Job id', { optional: false });
  const { rows: [job] } = await query(
    'SELECT job_id, title, status FROM jobs WHERE job_id = $1 AND company_id = $2', [id, req.user.companyId],
  );
  if (!job) throw new HttpError(404, 'Job not found in your company.');
  const { rows } = await query(
    `SELECT a.application_id, a.status, st.label AS status_label, a.applied_at, a.updated_at, a.cover_letter,
            s.user_id AS seeker_id, s.first_name, s.last_name, s.headline, s.city, s.experience_years,
            u.email, s.phone, r.resume_id, r.title AS resume_title,
            -- how many of the job's required skills the candidate has
            (SELECT COUNT(*) FROM seeker_skills ss
             JOIN job_skills js ON js.skill_id = ss.skill_id AND js.job_id = a.job_id
             WHERE ss.seeker_id = a.seeker_id) AS matching_skills,
            (SELECT COUNT(*) FROM job_skills js WHERE js.job_id = a.job_id) AS required_skills,
            (SELECT COUNT(*) FROM interviews i WHERE i.application_id = a.application_id) AS interviews
     FROM applications a
     JOIN job_seekers s           ON s.user_id   = a.seeker_id
     JOIN users u                 ON u.user_id   = a.seeker_id
     JOIN resumes r               ON r.resume_id = a.resume_id
     JOIN application_statuses st ON st.status   = a.status
     WHERE a.job_id = $1
     ORDER BY st.sort_order, a.applied_at`,
    [id],
  );
  res.json({ job, applications: rows });
}));

export default router;
