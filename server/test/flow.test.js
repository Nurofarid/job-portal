// End-to-end test of the whole defense scenario against a running server.
// Usage: start the server (npm start), then in another terminal: npm test
// It creates new accounts each time (unique emails), so it can be run again and again.
import assert from 'node:assert/strict';

const BASE = process.env.API_URL || 'http://localhost:4000/api';
const stamp = Date.now();
let passed = 0;

async function api(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data };
}
function step(name, fn) {
  return fn().then(() => { passed += 1; console.log(`  ✔ ${name}`); });
}
function pdfFile(text) {
  const pdf = `%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n% ${text}\ntrailer<</Root 1 0 R>>\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}

let employer, otherEmployer, seeker, jobId, resumeId, applicationId, secondApplicationId, interviewId;

console.log('Job Portal — full defense flow');

await step('1. company registers (user + company + employer in one transaction)', async () => {
  const r = await api('POST', '/auth/register/company', { body: {
    email: `hr${stamp}@testco.kg`, password: 'secret123', full_name: 'Test Recruiter', position: 'HR',
    company_name: `Test Company ${stamp}`, industry: 'Software', city: 'Bishkek' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  employer = r.data;
  assert.ok(employer.user.company_id);
});

await step('   same company name again is rejected (UNIQUE)', async () => {
  const r = await api('POST', '/auth/register/company', { body: {
    email: `hr2${stamp}@testco.kg`, password: 'secret123', full_name: 'X', company_name: `Test Company ${stamp}` } });
  assert.equal(r.status, 409);
  // the transaction rolled back: the user of the failed attempt must not exist
  const login = await api('POST', '/auth/login', { body: { email: `hr2${stamp}@testco.kg`, password: 'secret123' } });
  assert.equal(login.status, 401);
});

await step('2. job seeker registers and fills in the profile with skills', async () => {
  const r = await api('POST', '/auth/register/seeker', { body: {
    email: `seeker${stamp}@mail.kg`, password: 'secret123', first_name: 'Nuri', last_name: 'Test', city: 'Bishkek' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  seeker = r.data;
  const meta = await api('GET', '/meta');
  const ids = meta.data.skills.filter((s) => ['React', 'JavaScript', 'SQL'].includes(s.name)).map((s) => s.skill_id);
  const p = await api('PUT', '/seekers/me', { token: seeker.token, body: {
    first_name: 'Nuri', last_name: 'Test', headline: 'Junior developer', experience_years: 1, skill_ids: ids } });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  assert.equal(p.data.skills.length, 3);
});

await step('   duplicate email is rejected', async () => {
  const r = await api('POST', '/auth/register/seeker', { body: {
    email: `SEEKER${stamp}@mail.kg`, password: 'secret123', first_name: 'A', last_name: 'B' } });
  assert.equal(r.status, 409);
});

await step('3. employer posts a job with required skills', async () => {
  const meta = await api('GET', '/meta');
  const react = meta.data.skills.find((s) => s.name === 'React').skill_id;
  const r = await api('POST', '/jobs', { token: employer.token, body: {
    title: `Frontend Developer ${stamp}`, description: 'Build React interfaces', city: 'Bishkek',
    category_id: meta.data.categories[0].category_id, employment_type: 'full_time', work_mode: 'hybrid',
    salary_min: 800, salary_max: 1200, skill_ids: [react] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  jobId = r.data.job_id;
});

await step('   invalid salary range is rejected', async () => {
  const r = await api('POST', '/jobs', { token: employer.token, body: {
    title: 'Bad', description: 'x', city: 'Bishkek', category_id: 1, employment_type: 'full_time',
    salary_min: 2000, salary_max: 100 } });
  assert.equal(r.status, 400);
});

await step('   a job seeker cannot post a job', async () => {
  const r = await api('POST', '/jobs', { token: seeker.token, body: {} });
  assert.equal(r.status, 403);
});

await step('4. job search with keyword + filters finds the new job', async () => {
  const meta = await api('GET', '/meta');
  const react = meta.data.skills.find((s) => s.name === 'React').skill_id;
  const r = await api('GET', `/jobs?q=${stamp}&city=Bishkek&employment_type=full_time&salary_min=1000&skill_id=${react}`);
  assert.equal(r.status, 200);
  assert.equal(r.data.length, 1);
  assert.equal(r.data[0].job_id, jobId);
  const none = await api('GET', `/jobs?q=${stamp}&salary_min=5000`);
  assert.equal(none.data.length, 0);
});

await step('5. seeker uploads a PDF resume (stored in the database)', async () => {
  const form = new FormData();
  form.append('file', pdfFile('Nuri Test resume'), 'nuri_cv.pdf');
  form.append('title', 'My CV');
  const r = await api('POST', '/resumes', { token: seeker.token, form });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  resumeId = r.data.resume_id;
});

await step('   a non-PDF file is rejected', async () => {
  const form = new FormData();
  form.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
  const r = await api('POST', '/resumes', { token: seeker.token, form });
  assert.equal(r.status, 400);
});

await step('6. seeker applies to the job (application + history in one transaction)', async () => {
  const r = await api('POST', `/jobs/${jobId}/apply`, { token: seeker.token, body: { resume_id: resumeId, cover_letter: 'Hello!' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  applicationId = r.data.application_id;
  assert.equal(r.data.status, 'submitted');
});

await step('   applying to the same job twice is blocked (UNIQUE job_id + seeker_id)', async () => {
  const r = await api('POST', `/jobs/${jobId}/apply`, { token: seeker.token, body: { resume_id: resumeId } });
  assert.equal(r.status, 409);
  assert.match(r.data.error, /already applied/);
});

await step('   applying with someone else\'s resume is blocked (composite FK)', async () => {
  const r = await api('POST', '/jobs/7/apply', { token: seeker.token, body: { resume_id: 1 } });
  assert.equal(r.status, 400);
});

await step('7. employer reviews candidates and downloads the resume', async () => {
  const r = await api('GET', `/employer/jobs/${jobId}/applications`, { token: employer.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.applications.length, 1);
  assert.equal(r.data.applications[0].matching_skills, 1);
  const file = await api('GET', `/resumes/${resumeId}/file`, { token: employer.token });
  assert.equal(file.status, 200);
  assert.equal(Buffer.from(file.data).subarray(0, 4).toString(), '%PDF');
});

await step('   another company cannot see this candidate or the resume', async () => {
  const other = await api('POST', '/auth/login', { body: { email: 'talent@silkroad-analytics.kg', password: 'password123' } });
  assert.equal(other.status, 200);
  otherEmployer = other.data;
  assert.equal((await api('GET', `/applications/${applicationId}`, { token: otherEmployer.token })).status, 404);
  assert.equal((await api('GET', `/resumes/${resumeId}/file`, { token: otherEmployer.token })).status, 404);
});

await step('8. employer changes status: submitted -> under_review', async () => {
  const r = await api('PATCH', `/applications/${applicationId}/status`, { token: employer.token,
    body: { status: 'under_review', note: 'Shortlisted' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.status, 'under_review');
});

await step('   a not allowed move (under_review -> hired) is rejected', async () => {
  const r = await api('PATCH', `/applications/${applicationId}/status`, { token: employer.token, body: { status: 'hired' } });
  assert.equal(r.status, 400);
});

await step('9. scheduling an interview moves the status to "interview"', async () => {
  const when = new Date(Date.now() + 3 * 86400000).toISOString();
  const r = await api('POST', `/applications/${applicationId}/interviews`, { token: employer.token,
    body: { scheduled_at: when, mode: 'online', location: 'https://meet.example.com/x', interviewer_name: 'Test Recruiter' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  interviewId = r.data.interview_id;
  const d = await api('GET', `/applications/${applicationId}`, { token: seeker.token });
  assert.equal(d.data.status, 'interview');
});

await step('   interview completed with feedback and rating', async () => {
  const r = await api('PATCH', `/interviews/${interviewId}`, { token: employer.token,
    body: { status: 'completed', feedback: 'Good React knowledge', rating: 4 } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const bad = await api('PATCH', `/interviews/${interviewId}`, { token: employer.token, body: { status: 'completed', rating: 9 } });
  assert.equal(bad.status, 400);
});

await step('10. offer and hire, then the full history is visible to the candidate', async () => {
  for (const status of ['offered', 'hired']) {
    const r = await api('PATCH', `/applications/${applicationId}/status`, { token: employer.token, body: { status } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
  }
  const d = await api('GET', `/applications/${applicationId}`, { token: seeker.token });
  assert.deepEqual(d.data.history.map((h) => h.new_status), ['submitted', 'under_review', 'interview', 'offered', 'hired']);
  assert.equal(d.data.interviews.length, 1);
  assert.deepEqual(d.data.allowed_next, []);   // hired is final
});

await step('11. seeker withdraws another application; the employer cannot withdraw', async () => {
  const apply = await api('POST', '/jobs/1/apply', { token: seeker.token, body: { resume_id: resumeId } });
  assert.equal(apply.status, 201, JSON.stringify(apply.data));
  secondApplicationId = apply.data.application_id;
  const byEmployer = await api('PATCH', `/applications/${secondApplicationId}/status`,
    { token: (await api('POST', '/auth/login', { body: { email: 'hr@alatoo-software.kg', password: 'password123' } })).data.token,
      body: { status: 'withdrawn' } });
  assert.equal(byEmployer.status, 403);
  const r = await api('PATCH', `/applications/${secondApplicationId}/status`, { token: seeker.token, body: { status: 'withdrawn' } });
  assert.equal(r.status, 200);
  const mine = await api('GET', '/applications/mine', { token: seeker.token });
  assert.equal(mine.data.length, 2);
});

await step('12. reports: postings and responses for the company', async () => {
  const s = await api('GET', '/reports/summary', { token: employer.token });
  assert.equal(s.status, 200);
  assert.equal(s.data.jobs_posted, 1);
  assert.equal(s.data.applications, 1);
  assert.equal(s.data.hired, 1);
  const jobs = await api('GET', '/reports/jobs', { token: employer.token });
  assert.equal(jobs.data[0].hired, 1);
  const status = await api('GET', '/reports/status', { token: employer.token });
  assert.equal(status.data.length, 7);
  assert.equal((await api('GET', '/reports/skills', { token: employer.token })).status, 200);
  assert.equal((await api('GET', '/reports/summary', { token: seeker.token })).status, 403);
});

await step('13. closing the job stops new applications', async () => {
  const c = await api('PATCH', `/jobs/${jobId}/status`, { token: employer.token, body: { status: 'closed' } });
  assert.equal(c.status, 200);
  const late = await api('POST', '/auth/register/seeker', { body: {
    email: `late${stamp}@mail.kg`, password: 'secret123', first_name: 'Late', last_name: 'Seeker' } });
  const form = new FormData();
  form.append('file', pdfFile('late'), 'late.pdf');
  const res = await api('POST', '/resumes', { token: late.data.token, form });
  const r = await api('POST', `/jobs/${jobId}/apply`, { token: late.data.token, body: { resume_id: res.data.resume_id } });
  assert.equal(r.status, 400);
});

await step('14. SQL injection attempts do nothing (parameterized queries)', async () => {
  // classic login bypass: would log in as anyone if the SQL were built by gluing strings together
  const login = await api('POST', '/auth/login', { body: { email: "' OR '1'='1' --", password: "' OR '1'='1" } });
  assert.equal(login.status, 401);
  // trying to drop a table through the search box: treated as plain text to search for
  const search = await api('GET', `/jobs?q=${encodeURIComponent("'; DROP TABLE users; --")}`);
  assert.equal(search.status, 200);
  assert.equal(search.data.length, 0);
  // the users table is still there and login still works
  const ok = await api('POST', '/auth/login', { body: { email: `seeker${stamp}@mail.kg`, password: 'secret123' } });
  assert.equal(ok.status, 200);
  // an id that is not a number is rejected before it reaches the database
  assert.equal((await api('GET', '/jobs/1%20OR%201=1')).status, 400);
});

await step('15. security headers are set and protected pages need a valid token', async () => {
  const res = await fetch(`${BASE}/health`);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(res.headers.get('content-security-policy'));
  assert.equal((await api('GET', '/applications/mine')).status, 401);
  assert.equal((await api('GET', '/applications/mine', { token: 'fake.token.value' })).status, 401);
});

console.log(`\nAll ${passed} checks passed.`);
