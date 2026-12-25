// Lists used by forms and filters (categories, skills, statuses) and home page numbers.
import { Router } from 'express';
import { query } from '../db.js';
import { asyncRoute } from '../errors.js';

const router = Router();

// GET /api/meta
router.get('/meta', asyncRoute(async (req, res) => {
  const [categories, skills, statuses, cities, transitions] = await Promise.all([
    query('SELECT category_id, name FROM categories ORDER BY name'),
    query('SELECT skill_id, name FROM skills ORDER BY name'),
    query('SELECT status, label, is_final FROM application_statuses ORDER BY sort_order'),
    query(`SELECT DISTINCT city FROM jobs WHERE status = 'open' ORDER BY city`),
    query('SELECT from_status, to_status FROM status_transitions'),
  ]);
  res.json({
    categories: categories.rows,
    skills: skills.rows,
    statuses: statuses.rows,
    cities: cities.rows.map((r) => r.city),
    transitions: transitions.rows,
  });
}));

// GET /api/stats — numbers for the home page
router.get('/stats', asyncRoute(async (req, res) => {
  const { rows: [stats] } = await query(`
    SELECT (SELECT COUNT(*) FROM jobs WHERE status = 'open') AS open_jobs,
           (SELECT COUNT(*) FROM companies)                  AS companies,
           (SELECT COUNT(*) FROM job_seekers)                AS job_seekers,
           (SELECT COUNT(*) FROM applications)               AS applications`);
  res.json(stats);
}));

export default router;
