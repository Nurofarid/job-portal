// Applying to jobs, reviewing candidates, status changes with history, interviews.
import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { asyncRoute, HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { clean, oneOf, requireFields, toInt } from '../validate.js';

const router = Router();

// Loads an application and checks that the logged-in user may see it:
// the candidate who applied, or an employer of the company that posted the job.
// `lock` adds FOR UPDATE so two people cannot change it at the same moment.
async function loadAccessible(db, applicationId, user, { lock = false } = {}) {
  const { rows: [app] } = await db.query(
    `SELECT a.application_id, a.status, a.seeker_id, a.job_id, j.company_id, j.title
     FROM applications a JOIN jobs j ON j.job_id = a.job_id
     WHERE a.application_id = $1
     ${lock ? 'FOR UPDATE OF a' : ''}`,
    [applicationId],
  );
  const allowed = app && (
    (user.role === 'job_seeker' && app.seeker_id === user.userId) ||
    (user.role === 'employer' && app.company_id === user.companyId));
  if (!allowed) throw new HttpError(404, 'Application not found.');
  return app;
}

// Changes the status inside an open transaction and records it in the history.
// The move must exist in the status_transitions table (e.g. hired -> submitted is not allowed).
export async function changeStatus(client, app, newStatus, userId, note) {
  const { rows: [ok] } = await client.query(
    'SELECT 1 FROM status_transitions WHERE from_status = $1 AND to_status = $2',
    [app.status, newStatus],
  );
  if (!ok) throw new HttpError(400, `Cannot change status from "${app.status}" to "${newStatus}".`);
  await client.query(
    'UPDATE applications SET status = $1, updated_at = now() WHERE application_id = $2',
    [newStatus, app.application_id],
  );
  await client.query(
    `INSERT INTO application_status_history (application_id, old_status, new_status, changed_by, note)
     VALUES ($1, $2, $3, $4, $5)`,
    [app.application_id, app.status, newStatus, userId, note],
  );
}

// POST /api/jobs/:id/apply — a job seeker applies with one of their resumes.
// Application + first history row are saved together in one transaction.
router.post('/jobs/:id/apply', requireAuth, requireRole('job_seeker'), asyncRoute(async (req, res) => {
  const jobId = toInt(req.params.id, 'Job id', { optional: false });
  requireFields(req.body, ['resume_id']);
  const resumeId = toInt(req.body.resume_id, 'Resume', { optional: false });

  const application = await withTransaction(async (client) => {
    // FOR SHARE: the job cannot be closed while we are applying to it
    const { rows: [job] } = await client.query(
      `SELECT status, deadline < CURRENT_DATE AS expired FROM jobs WHERE job_id = $1 FOR SHARE`,
      [jobId],
    );
    if (!job) throw new HttpError(404, 'Job not found.');
    if (job.status !== 'open' || job.expired) throw new HttpError(400, 'This job is no longer accepting applications.');

    // the UNIQUE (job_id, seeker_id) constraint stops a second application (-> 409)
    const { rows: [app] } = await client.query(
      `INSERT INTO applications (job_id, seeker_id, resume_id, cover_letter)
       VALUES ($1, $2, $3, $4)
       RETURNING application_id, job_id, status, applied_at`,
      [jobId, req.user.userId, resumeId, clean(req.body.cover_letter)],
    );
    await client.query(
      `INSERT INTO application_status_history (application_id, old_status, new_status, changed_by, note)
       VALUES ($1, NULL, 'submitted', $2, 'Application submitted')`,
      [app.application_id, req.user.userId],
    );
    return app;
  });
  res.status(201).json(application);
}));

// GET /api/applications/mine — the job seeker's applications
router.get('/applications/mine', requireAuth, requireRole('job_seeker'), asyncRoute(async (req, res) => {
  const { rows } = await query(
    `SELECT a.application_id, a.status, st.label AS status_label, st.is_final, a.applied_at, a.updated_at,
            j.job_id, j.title, j.city, j.status AS job_status, c.name AS company_name, r.title AS resume_title,
            (SELECT MIN(i.scheduled_at) FROM interviews i
             WHERE i.application_id = a.application_id AND i.status = 'scheduled') AS next_interview
     FROM applications a
     JOIN jobs j                  ON j.job_id     = a.job_id
     JOIN companies c             ON c.company_id = j.company_id
     JOIN resumes r               ON r.resume_id  = a.resume_id
     JOIN application_statuses st ON st.status    = a.status
     WHERE a.seeker_id = $1
     ORDER BY a.applied_at DESC`,
    [req.user.userId],
  );
  res.json(rows);
}));

// GET /api/applications/:id — full details: candidate, job, history, interviews
router.get('/applications/:id', requireAuth, asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Application id', { optional: false });
  await loadAccessible({ query }, id, req.user);

  const [{ rows: [details] }, { rows: history }, { rows: interviews }, { rows: allowedNext }] = await Promise.all([
    query(
      `SELECT a.application_id, a.status, st.label AS status_label, st.is_final, a.cover_letter,
              a.applied_at, a.updated_at,
              j.job_id, j.title, j.city, c.company_id, c.name AS company_name,
              s.user_id AS seeker_id, s.first_name, s.last_name, s.headline, s.city AS seeker_city,
              s.phone, s.about, s.education, s.experience_years, u.email,
              r.resume_id, r.title AS resume_title, r.original_name,
              COALESCE((SELECT json_agg(sk.name ORDER BY sk.name)
                        FROM seeker_skills ss JOIN skills sk ON sk.skill_id = ss.skill_id
                        WHERE ss.seeker_id = s.user_id), '[]') AS skills
       FROM applications a
       JOIN application_statuses st ON st.status    = a.status
       JOIN jobs j                  ON j.job_id     = a.job_id
       JOIN companies c             ON c.company_id = j.company_id
       JOIN job_seekers s           ON s.user_id    = a.seeker_id
       JOIN users u                 ON u.user_id    = a.seeker_id
       JOIN resumes r               ON r.resume_id  = a.resume_id
       WHERE a.application_id = $1`,
      [id],
    ),
    query(
      `SELECT h.history_id, h.old_status, h.new_status, st.label AS new_label, h.note, h.changed_at,
              COALESCE(e.full_name, s.first_name || ' ' || s.last_name) AS changed_by_name,
              u.role AS changed_by_role
       FROM application_status_history h
       JOIN application_statuses st ON st.status = h.new_status
       JOIN users u            ON u.user_id = h.changed_by
       LEFT JOIN employers e   ON e.user_id = h.changed_by
       LEFT JOIN job_seekers s ON s.user_id = h.changed_by
       WHERE h.application_id = $1
       ORDER BY h.changed_at, h.history_id`,
      [id],
    ),
    query('SELECT * FROM interviews WHERE application_id = $1 ORDER BY scheduled_at', [id]),
    query(
      `SELECT t.to_status AS status, st.label
       FROM applications a
       JOIN status_transitions t    ON t.from_status = a.status
       JOIN application_statuses st ON st.status     = t.to_status
       WHERE a.application_id = $1
       ORDER BY st.sort_order`,
      [id],
    ),
  ]);
  // a seeker may only withdraw; employers may do every other allowed move
  details.allowed_next = allowedNext.filter((s) =>
    (req.user.role === 'job_seeker' ? s.status === 'withdrawn' : s.status !== 'withdrawn'));
  res.json({ ...details, history, interviews });
}));

// PATCH /api/applications/:id/status — employer moves a candidate forward or rejects;
// the candidate can only withdraw. Status + history change together (transaction).
router.patch('/applications/:id/status', requireAuth, asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Application id', { optional: false });
  requireFields(req.body, ['status']);
  const newStatus = String(req.body.status);
  if (req.user.role === 'job_seeker' && newStatus !== 'withdrawn') {
    throw new HttpError(403, 'Candidates can only withdraw their application.');
  }
  if (req.user.role === 'employer' && newStatus === 'withdrawn') {
    throw new HttpError(403, 'Only the candidate can withdraw an application.');
  }
  await withTransaction(async (client) => {
    const app = await loadAccessible(client, id, req.user, { lock: true });
    await changeStatus(client, app, newStatus, req.user.userId, clean(req.body.note));
  });
  const { rows: [updated] } = await query(
    `SELECT a.application_id, a.status, st.label AS status_label, a.updated_at
     FROM applications a JOIN application_statuses st ON st.status = a.status
     WHERE a.application_id = $1`,
    [id],
  );
  res.json(updated);
}));

// GET /api/applications/:id/history
router.get('/applications/:id/history', requireAuth, asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Application id', { optional: false });
  await loadAccessible({ query }, id, req.user);
  const { rows } = await query(
    `SELECT h.old_status, h.new_status, h.note, h.changed_at, u.email AS changed_by
     FROM application_status_history h JOIN users u ON u.user_id = h.changed_by
     WHERE h.application_id = $1 ORDER BY h.changed_at, h.history_id`,
    [id],
  );
  res.json(rows);
}));

// ------------------------------- interviews -------------------------------

// POST /api/applications/:id/interviews — schedule an interview.
// If the candidate is still "under review", the status moves to "interview"
// in the same transaction (with a history row).
router.post('/applications/:id/interviews', requireAuth, requireRole('employer'), asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Application id', { optional: false });
  const b = req.body;
  requireFields(b, ['scheduled_at', 'mode']);
  const when = new Date(b.scheduled_at);
  if (Number.isNaN(when.getTime())) throw new HttpError(400, 'Please choose a valid date and time.');
  if (when < new Date()) throw new HttpError(400, 'The interview time must be in the future.');

  const interview = await withTransaction(async (client) => {
    const app = await loadAccessible(client, id, req.user, { lock: true });
    if (!['under_review', 'interview'].includes(app.status)) {
      throw new HttpError(400, 'Move the candidate to "Under review" before scheduling an interview.');
    }
    if (app.status === 'under_review') {
      await changeStatus(client, app, 'interview', req.user.userId, 'Interview scheduled');
    }
    const { rows: [row] } = await client.query(
      `INSERT INTO interviews (application_id, scheduled_at, duration_minutes, mode, location, interviewer_name)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [id, when.toISOString(), toInt(b.duration_minutes, 'Duration', { min: 15, max: 480 }) ?? 60,
        oneOf(b.mode, ['online', 'onsite', 'phone'], 'Mode'), clean(b.location), clean(b.interviewer_name)],
    );
    return row;
  });
  res.status(201).json(interview);
}));

// PATCH /api/interviews/:id — mark completed / cancelled, add feedback and rating
router.patch('/interviews/:id', requireAuth, requireRole('employer'), asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Interview id', { optional: false });
  const status = oneOf(req.body.status, ['scheduled', 'completed', 'cancelled'], 'Status');
  const rating = toInt(req.body.rating, 'Rating', { min: 1, max: 5 });
  const { rows: [row] } = await query(
    `UPDATE interviews i
     SET status = $1, feedback = $2, rating = $3
     FROM applications a, jobs j
     WHERE i.interview_id = $4 AND a.application_id = i.application_id
       AND j.job_id = a.job_id AND j.company_id = $5
     RETURNING i.*`,
    [status, clean(req.body.feedback), rating, id, req.user.companyId],
  );
  if (!row) throw new HttpError(404, 'Interview not found.');
  res.json(row);
}));

// GET /api/interviews — employer: my company's interviews; seeker: my interviews
router.get('/interviews', requireAuth, asyncRoute(async (req, res) => {
  const isEmployer = req.user.role === 'employer';
  const { rows } = await query(
    `SELECT i.interview_id, i.scheduled_at, i.duration_minutes, i.mode, i.location, i.interviewer_name,
            i.status, i.feedback, i.rating, a.application_id, j.title, c.name AS company_name,
            s.first_name || ' ' || s.last_name AS candidate
     FROM interviews i
     JOIN applications a ON a.application_id = i.application_id
     JOIN jobs j         ON j.job_id         = a.job_id
     JOIN companies c    ON c.company_id     = j.company_id
     JOIN job_seekers s  ON s.user_id        = a.seeker_id
     WHERE ${isEmployer ? 'j.company_id = $1' : 'a.seeker_id = $1'}
     ORDER BY (i.status = 'scheduled') DESC, i.scheduled_at`,
    [isEmployer ? req.user.companyId : req.user.userId],
  );
  res.json(rows);
}));

export default router;
