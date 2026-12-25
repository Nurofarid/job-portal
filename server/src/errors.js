// Turns errors into clear JSON responses, including database errors.

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps an async route so that thrown errors reach the error handler.
export const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Friendly messages for the constraints defined in database/schema.sql
const CONSTRAINT_MESSAGES = {
  uq_users_email: 'An account with this email already exists.',
  uq_companies_name: 'A company with this name is already registered.',
  uq_one_application_per_job: 'You have already applied to this job.',
  uq_skills_name: 'This skill already exists.',
  chk_users_email: 'Please enter a valid email address.',
  chk_jobs_salary: 'Maximum salary must be greater than or equal to minimum salary, and both must be positive.',
  chk_jobs_type: 'Unknown employment type.',
  chk_jobs_mode: 'Unknown work mode.',
  chk_jobs_experience: 'Experience must be between 0 and 60 years.',
  chk_seeker_experience: 'Experience must be between 0 and 60 years.',
  chk_resumes_type: 'Only PDF resumes are accepted.',
  chk_resumes_size: 'The resume must be smaller than 5 MB.',
  chk_interviews_rating: 'Rating must be between 1 and 5.',
  chk_interviews_mode: 'Interview mode must be online, onsite or phone.',
  chk_interviews_duration: 'Interview duration must be between 15 and 480 minutes.',
  chk_status_transition: 'This status change is not allowed.',
  fk_applications_resume_owner: 'You can only attach your own resume.',
  fk_jobs_poster_company: 'You can only post jobs for your own company.',
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  // PostgreSQL error codes: https://www.postgresql.org/docs/current/errcodes-appendix.html
  if (err.code === '23505') {
    return res.status(409).json({ error: CONSTRAINT_MESSAGES[err.constraint] || 'This record already exists.' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: CONSTRAINT_MESSAGES[err.constraint] || 'A referenced record does not exist.' });
  }
  if (err.code === '23514' || err.code === '23502') {
    return res.status(400).json({ error: CONSTRAINT_MESSAGES[err.constraint] || 'Some fields are missing or invalid.' });
  }
  if (err.code === '22P02' || err.code === '22007' || err.code === '22008' || err.code === '22003') {
    return res.status(400).json({ error: 'One of the values has the wrong format.' });
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'The resume must be smaller than 5 MB.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on the server.' });
}
