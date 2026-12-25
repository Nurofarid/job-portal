// Registration and login for job seekers and companies.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { query, withTransaction } from '../db.js';
import { asyncRoute, HttpError } from '../errors.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { checkEmail, checkPassword, clean, requireFields, toInt } from '../validate.js';

const router = Router();

// Brute-force protection: after 10 wrong passwords from the same computer
// within 15 minutes, login is blocked for the rest of that window.
// Successful logins are not counted.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many failed login attempts. Please wait 15 minutes and try again.' },
});

// POST /api/auth/register/seeker — creates a user and a job seeker profile together
router.post('/register/seeker', asyncRoute(async (req, res) => {
  const b = req.body;
  requireFields(b, ['email', 'password', 'first_name', 'last_name']);
  const email = checkEmail(b.email);
  const hash = await bcrypt.hash(checkPassword(b.password), 10);

  const user = await withTransaction(async (client) => {
    const { rows: [u] } = await client.query(
      `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'job_seeker')
       RETURNING user_id, email, role`,
      [email, hash],
    );
    await client.query(
      `INSERT INTO job_seekers (user_id, first_name, last_name, phone, city, headline, experience_years)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [u.user_id, clean(b.first_name), clean(b.last_name), clean(b.phone), clean(b.city),
        clean(b.headline), toInt(b.experience_years, 'Experience', { min: 0, max: 60 }) ?? 0],
    );
    return u;
  });
  res.status(201).json({ token: signToken(user), user });
}));

// POST /api/auth/register/company — creates a user, a company and links them as employer
router.post('/register/company', asyncRoute(async (req, res) => {
  const b = req.body;
  requireFields(b, ['email', 'password', 'full_name', 'company_name']);
  const email = checkEmail(b.email);
  const hash = await bcrypt.hash(checkPassword(b.password), 10);

  const user = await withTransaction(async (client) => {
    const { rows: [u] } = await client.query(
      `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'employer')
       RETURNING user_id, email, role`,
      [email, hash],
    );
    const { rows: [c] } = await client.query(
      `INSERT INTO companies (name, industry, city, website, description)
       VALUES ($1, $2, $3, $4, $5) RETURNING company_id`,
      [clean(b.company_name), clean(b.industry), clean(b.city), clean(b.website), clean(b.description)],
    );
    await client.query(
      `INSERT INTO employers (user_id, company_id, full_name, position) VALUES ($1, $2, $3, $4)`,
      [u.user_id, c.company_id, clean(b.full_name), clean(b.position)],
    );
    return { ...u, company_id: c.company_id };
  });
  res.status(201).json({ token: signToken(user), user });
}));

// POST /api/auth/login
router.post('/login', loginLimiter, asyncRoute(async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const email = String(req.body.email).trim().toLowerCase();
  const { rows: [user] } = await query(
    `SELECT u.user_id, u.email, u.role, u.password_hash, e.company_id
     FROM users u
     LEFT JOIN employers e ON e.user_id = u.user_id
     WHERE u.email = $1`,
    [email],
  );
  if (!user || !(await bcrypt.compare(String(req.body.password), user.password_hash))) {
    throw new HttpError(401, 'Wrong email or password.');
  }
  delete user.password_hash;
  res.json({ token: signToken(user), user });
}));

// GET /api/auth/me — who is logged in, with their name and company
router.get('/me', requireAuth, asyncRoute(async (req, res) => {
  const { rows: [me] } = await query(
    `SELECT u.user_id, u.email, u.role,
            COALESCE(s.first_name || ' ' || s.last_name, e.full_name) AS name,
            e.company_id, c.name AS company_name
     FROM users u
     LEFT JOIN job_seekers s ON s.user_id    = u.user_id
     LEFT JOIN employers   e ON e.user_id    = u.user_id
     LEFT JOIN companies   c ON c.company_id = e.company_id
     WHERE u.user_id = $1`,
    [req.user.userId],
  );
  if (!me) throw new HttpError(401, 'Account not found. Please log in again.');
  res.json(me);
}));

export default router;
