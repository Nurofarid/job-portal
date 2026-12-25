// Job posting and response reports (GROUP BY + aggregate queries on the server).
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox, Loading } from '../components/ui.jsx';
import { date } from '../format.js';

export default function Reports() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([api('/reports/summary'), api('/reports/jobs'), api('/reports/status'), api('/reports/skills')])
      .then(([summary, jobs, status, skills]) => setData({ summary, jobs, status, skills }))
      .catch((e) => setError(e.message));
  }, []);

  if (!data) return error ? <ErrorBox error={error} /> : <Loading />;
  const { summary, jobs, status, skills } = data;
  const maxStatus = Math.max(1, ...status.map((s) => s.count));

  return (
    <>
      <div className="row space wrap">
        <div><h1>Reports</h1><p className="muted">{user?.company_name} · live from the database</p></div>
        <button type="button" className="btn btn-ghost no-print" onClick={() => window.print()}>Print</button>
      </div>
      <section className="stats">
        <div className="stat"><b>{summary.jobs_posted}</b><span>jobs posted</span></div>
        <div className="stat"><b>{summary.open_jobs}</b><span>open now</span></div>
        <div className="stat"><b>{summary.applications}</b><span>applications</span></div>
        <div className="stat"><b>{summary.avg_applications_per_job ?? 0}</b><span>avg per job</span></div>
        <div className="stat"><b>{summary.hired}</b><span>hired</span></div>
        <div className="stat"><b>{summary.avg_days_to_hire ?? '—'}</b><span>avg days to hire</span></div>
        <div className="stat"><b>{summary.upcoming_interviews}</b><span>upcoming interviews</span></div>
      </section>

      <section className="card">
        <h2>Applications by status</h2>
        <div className="bars">
          {status.map((s) => (
            <div className="bar-row" key={s.status}>
              <span className="bar-label">{s.label}</span>
              <span className="bar-track"><span className={`bar-fill status-${s.status}`} style={{ width: `${(s.count / maxStatus) * 100}%` }} /></span>
              <span className="bar-value">{s.count}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Responses per job posting</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Job</th><th>Posted</th><th>Status</th><th>Total</th><th>Submitted</th><th>Review</th><th>Interview</th><th>Offered</th><th>Hired</th><th>Rejected</th><th>Withdrawn</th><th>Last application</th></tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.job_id}>
                  <td><strong>{j.title}</strong></td><td>{date(j.created_at)}</td>
                  <td><span className={`badge job-${j.status}`}>{j.status}</span></td>
                  <td><strong>{j.total}</strong></td><td>{j.submitted}</td><td>{j.under_review}</td><td>{j.interview}</td>
                  <td>{j.offered}</td><td>{j.hired}</td><td>{j.rejected}</td><td>{j.withdrawn}</td>
                  <td>{date(j.last_application)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Skills we ask for</h2>
        {skills.length === 0 ? <p className="muted">Add required skills to your jobs to see this report.</p> : (
          <table className="table">
            <thead><tr><th>Skill</th><th>Jobs requiring it</th><th>Applicants who have it</th></tr></thead>
            <tbody>{skills.map((s) => <tr key={s.name}><td>{s.name}</td><td>{s.jobs_requiring}</td><td>{s.applicants_with_skill}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
