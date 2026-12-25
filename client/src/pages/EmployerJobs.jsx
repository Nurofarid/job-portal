import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Empty, ErrorBox, Loading } from '../components/ui.jsx';
import { TYPE_LABELS, date } from '../format.js';

export default function EmployerJobs() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState('');
  const load = () => api('/employer/jobs').then(setJobs).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const toggle = async (job) => {
    setError('');
    try {
      await api(`/jobs/${job.job_id}/status`, { method: 'PATCH', body: { status: job.status === 'open' ? 'closed' : 'open' } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <div className="row space wrap">
        <div>
          <h1>Our jobs</h1>
          <p className="muted">{user?.company_name}</p>
        </div>
        <Link to="/employer/jobs/new" className="btn btn-primary">+ Post a job</Link>
      </div>
      <ErrorBox error={error} />
      {jobs === null ? <Loading /> : jobs.length === 0 ? (
        <Empty>No jobs posted yet. <Link to="/employer/jobs/new">Post your first job</Link>.</Empty>
      ) : (
        <table className="table card">
          <thead>
            <tr><th>Job</th><th>Posted</th><th>Status</th><th>Total</th><th>New</th><th>In progress</th><th>Hired</th><th>Rejected</th><th /></tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.job_id}>
                <td><Link to={`/jobs/${j.job_id}`}><strong>{j.title}</strong></Link>
                  <div className="muted small">{j.city} · {TYPE_LABELS[j.employment_type]} · by {j.posted_by_name}</div></td>
                <td>{date(j.created_at)}</td>
                <td><span className={`badge job-${j.status}`}>{j.status}</span></td>
                <td><strong>{j.total}</strong></td>
                <td>{j.new_count}</td>
                <td>{j.in_progress}</td>
                <td>{j.hired}</td>
                <td>{j.rejected}</td>
                <td className="actions">
                  <Link className="btn btn-primary btn-sm" to={`/employer/jobs/${j.job_id}/applicants`}>Candidates</Link>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggle(j)}>{j.status === 'open' ? 'Close' : 'Reopen'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
