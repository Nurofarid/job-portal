import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox, Loading, StatusBadge, SuccessBox } from '../components/ui.jsx';
import { MODE_LABELS, TYPE_LABELS, date, salary } from '../format.js';

export default function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [job, setJob] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [resumeId, setResumeId] = useState('');
  const [cover, setCover] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api(`/jobs/${id}`).then(setJob).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (user?.role === 'job_seeker') {
      api('/resumes').then((r) => { setResumes(r); if (r[0]) setResumeId(String(r[0].resume_id)); }).catch(() => {});
    }
  }, [user]);

  const applyNow = async (e) => {
    e.preventDefault();
    setError(''); setMessage(''); setBusy(true);
    try {
      await api(`/jobs/${id}/apply`, { method: 'POST', body: { resume_id: Number(resumeId), cover_letter: cover } });
      setMessage('Your application was sent. You can follow its status in "My applications".');
      setCover('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!job) return error ? <ErrorBox error={error} /> : <Loading />;
  const expired = job.deadline && new Date(job.deadline) < new Date(new Date().toDateString());
  const accepting = job.status === 'open' && !expired;

  return (
    <div className="with-sidebar reverse">
      <article className="card">
        <Link to="/jobs" className="small">← Back to jobs</Link>
        <h1>{job.title}</h1>
        <div className="muted">{job.company_name} · {job.city} · {job.category_name}</div>
        <div className="tags">
          <span className="tag">{TYPE_LABELS[job.employment_type]}</span>
          <span className="tag">{MODE_LABELS[job.work_mode]}</span>
          <span className="tag">{job.experience_required ? `${job.experience_required}+ years experience` : 'No experience needed'}</span>
          {!accepting && <span className="tag tag-closed">Closed</span>}
        </div>
        <p className="salary big">{salary(job.salary_min, job.salary_max)} <span className="muted small">per month</span></p>
        <h3>About the job</h3>
        <p className="pre">{job.description}</p>
        {job.skills.length > 0 && (
          <>
            <h3>Required skills</h3>
            <div className="tags">{job.skills.map((s) => <span key={s.skill_id} className="tag tag-skill">{s.name}</span>)}</div>
          </>
        )}
        <h3>About {job.company_name}</h3>
        <p>{job.company?.description || 'No description yet.'}</p>
        {job.company?.website && <a href={job.company.website} target="_blank" rel="noreferrer">{job.company.website}</a>}
        <p className="muted small">Posted {date(job.created_at)}{job.deadline ? ` · Apply by ${date(job.deadline)}` : ''} · {job.applications_count} applicant(s)</p>
      </article>

      <aside className="card apply-box">
        <h2>Apply</h2>
        <SuccessBox message={message} />
        <ErrorBox error={error} />
        {!user && <p><Link to="/login" state={{ from: `/jobs/${id}` }}>Log in</Link> or <Link to="/register?type=seeker">create an account</Link> to apply.</p>}
        {user?.role === 'employer' && <p className="muted">Employers cannot apply to jobs.</p>}
        {user?.role === 'job_seeker' && job.my_application && (
          <div>
            <p>You applied on {date(job.my_application.applied_at)}.</p>
            <p>Status: <StatusBadge status={job.my_application.status} label={job.my_application.status_label} /></p>
            <Link className="btn btn-ghost" to={`/applications/${job.my_application.application_id}`}>View application</Link>
          </div>
        )}
        {user?.role === 'job_seeker' && !job.my_application && !accepting && <p className="muted">This job is no longer accepting applications.</p>}
        {user?.role === 'job_seeker' && !job.my_application && accepting && (
          resumes.length === 0 ? (
            <p>You need a resume first. <Link to="/seeker/resumes">Upload a PDF resume</Link>.</p>
          ) : (
            <form onSubmit={applyNow}>
              <label>Resume
                <select value={resumeId} onChange={(e) => setResumeId(e.target.value)} required>
                  {resumes.map((r) => <option key={r.resume_id} value={r.resume_id}>{r.title}</option>)}
                </select>
              </label>
              <label>Cover letter (optional)
                <textarea rows="5" value={cover} onChange={(e) => setCover(e.target.value)} placeholder="Why are you a good fit?" />
              </label>
              <button className="btn btn-primary full" disabled={busy}>{busy ? 'Sending…' : 'Submit application'}</button>
            </form>
          )
        )}
      </aside>
    </div>
  );
}
