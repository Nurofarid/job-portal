// JSON Web Token (JWT) login checks.
import jwt from 'jsonwebtoken';
import { HttpError } from '../errors.js';

const SECRET = process.env.JWT_SECRET || 'change-this-secret-in-.env';

export function signToken(user) {
  return jwt.sign(
    { userId: user.user_id, role: user.role, companyId: user.company_id ?? null },
    SECRET,
    { expiresIn: '7d' },
  );
}

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

// Route needs a logged-in user. Puts { userId, role, companyId } on req.user.
export function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return next(new HttpError(401, 'Please log in first.'));
  try {
    req.user = jwt.verify(token, SECRET);
    return next();
  } catch {
    return next(new HttpError(401, 'Your session has expired. Please log in again.'));
  }
}

// Route works with or without login (e.g. job details show "already applied").
export function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try { req.user = jwt.verify(token, SECRET); } catch { /* treat as guest */ }
  }
  next();
}

// Route is only for one role: requireRole('employer') or requireRole('job_seeker')
export const requireRole = (role) => (req, res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please log in first.'));
  if (req.user.role !== role) {
    const who = role === 'employer' ? 'employers' : 'job seekers';
    return next(new HttpError(403, `This action is only for ${who}.`));
  }
  return next();
};
