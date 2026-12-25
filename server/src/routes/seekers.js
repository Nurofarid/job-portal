// Job seeker profile and resumes.
import { Router } from 'express';
import multer from 'multer';
import { query, withTransaction } from '../db.js';
import { asyncRoute, HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { clean, requireFields, toIdList, toInt } from '../validate.js';

const router = Router();
const MAX_RESUME_BYTES = 5 * 1024 * 1024;
// keep the uploaded file in memory, then save its bytes in the database
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_RESUME_BYTES } });

async function loadProfile(userId) {
  const { rows: [profile] } = await query(
    `SELECT s.user_id, u.email, s.first_name, s.last_name, s.phone, s.city, s.headline,
            s.about, s.education, s.experience_years, s.updated_at,
            COALESCE(json_agg(json_build_object('skill_id', sk.skill_id, 'name', sk.name)
                     ORDER BY sk.name) FILTER (WHERE sk.skill_id IS NOT NULL), '[]') AS skills
     FROM job_seekers s
     JOIN users u ON u.user_id = s.user_id
     LEFT JOIN seeker_skills ss ON ss.seeker_id = s.user_id
     LEFT JOIN skills sk        ON sk.skill_id  = ss.skill_id
     WHERE s.user_id = $1
     GROUP BY s.user_id, u.email`,
    [userId],
  );
  if (!profile) throw new HttpError(404, 'Profile not found.');
  return profile;
}

// GET /api/seekers/me
router.get('/seekers/me', requireAuth, requireRole('job_seeker'), asyncRoute(async (req, res) => {
  res.json(await loadProfile(req.user.userId));
}));

// PUT /api/seekers/me — update profile and replace the skill list in one transaction
router.put('/seekers/me', requireAuth, requireRole('job_seeker'), asyncRoute(async (req, res) => {
  const b = req.body;
  requireFields(b, ['first_name', 'last_name']);
  const skillIds = toIdList(b.skill_ids, 'Skills');
  const experience = toInt(b.experience_years, 'Experience', { min: 0, max: 60 }) ?? 0;

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE job_seekers
       SET first_name = $2, last_name = $3, phone = $4, city = $5, headline = $6,
           about = $7, education = $8, experience_years = $9, updated_at = now()
       WHERE user_id = $1`,
      [req.user.userId, clean(b.first_name), clean(b.last_name), clean(b.phone), clean(b.city),
        clean(b.headline), clean(b.about), clean(b.education), experience],
    );
    await client.query('DELETE FROM seeker_skills WHERE seeker_id = $1', [req.user.userId]);
    if (skillIds.length) {
      await client.query(
        `INSERT INTO seeker_skills (seeker_id, skill_id) SELECT $1, unnest($2::int[])`,
        [req.user.userId, skillIds],
      );
    }
  });
  res.json(await loadProfile(req.user.userId));
}));

// GET /api/resumes — my resumes (without the file bytes)
router.get('/resumes', requireAuth, requireRole('job_seeker'), asyncRoute(async (req, res) => {
  const { rows } = await query(
    `SELECT r.resume_id, r.title, r.original_name, r.size_bytes, r.uploaded_at,
            COUNT(a.application_id) AS used_in_applications
     FROM resumes r
     LEFT JOIN applications a ON a.resume_id = r.resume_id
     WHERE r.seeker_id = $1
     GROUP BY r.resume_id
     ORDER BY r.uploaded_at DESC`,
    [req.user.userId],
  );
  res.json(rows);
}));

// POST /api/resumes — upload a PDF (form field "file", optional "title")
router.post('/resumes', requireAuth, requireRole('job_seeker'), upload.single('file'), asyncRoute(async (req, res) => {
  const file = req.file;
  if (!file) throw new HttpError(400, 'Please choose a PDF file.');
  // check the real file content, not just the name: every PDF starts with "%PDF"
  if (file.mimetype !== 'application/pdf' || file.buffer.subarray(0, 4).toString() !== '%PDF') {
    throw new HttpError(400, 'Only PDF resumes are accepted.');
  }
  const title = clean(req.body.title) || file.originalname.replace(/\.pdf$/i, '');
  const { rows: [resume] } = await query(
    `INSERT INTO resumes (seeker_id, title, original_name, mime_type, size_bytes, file_data)
     VALUES ($1, $2, $3, 'application/pdf', $4, $5)
     RETURNING resume_id, title, original_name, size_bytes, uploaded_at`,
    [req.user.userId, title.slice(0, 100), file.originalname.slice(0, 255), file.size, file.buffer],
  );
  res.status(201).json({ ...resume, used_in_applications: 0 });
}));

// DELETE /api/resumes/:id — only if no application uses it
router.delete('/resumes/:id', requireAuth, requireRole('job_seeker'), asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Resume id', { optional: false });
  const { rows: [r] } = await query(
    `SELECT r.resume_id, COUNT(a.application_id) AS used
     FROM resumes r LEFT JOIN applications a ON a.resume_id = r.resume_id
     WHERE r.resume_id = $1 AND r.seeker_id = $2
     GROUP BY r.resume_id`,
    [id, req.user.userId],
  );
  if (!r) throw new HttpError(404, 'Resume not found.');
  if (r.used > 0) throw new HttpError(409, 'This resume is attached to an application and cannot be deleted.');
  await query('DELETE FROM resumes WHERE resume_id = $1', [id]);
  res.status(204).end();
}));

// GET /api/resumes/:id/file — download. Allowed for the owner, or for an
// employer whose company received an application with this resume.
router.get('/resumes/:id/file', requireAuth, asyncRoute(async (req, res) => {
  const id = toInt(req.params.id, 'Resume id', { optional: false });
  const { rows: [r] } = await query(
    `SELECT r.original_name, r.file_data
     FROM resumes r
     WHERE r.resume_id = $1
       AND (r.seeker_id = $2
            OR EXISTS (SELECT 1
                       FROM applications a
                       JOIN jobs j ON j.job_id = a.job_id
                       WHERE a.resume_id = r.resume_id AND j.company_id = $3))`,
    [id, req.user.userId, req.user.companyId ?? -1],
  );
  if (!r) throw new HttpError(404, 'Resume not found or you do not have access to it.');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(r.original_name)}"`);
  res.send(r.file_data);
}));

export default router;
