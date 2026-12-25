import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Empty, ErrorBox, Loading, StatusBadge } from '../components/ui.jsx';
import { date, dateTime } from '../format.js';

export default function SeekerApplications() {
  const [apps, setApps] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/applications/mine').then(setApps).catch((e) => setError(e.message)); }, []);

  return (
    <>
      <h1>My applications</h1>
      <ErrorBox error={error} />
      {apps === null ? <Loading /> : apps.length === 0 ? (
        <Empty>You have not applied to any job yet. <Link to="/jobs">Browse jobs</Link>.</Empty>
      ) : (
        <table className="table card">
          <thead><tr><th>Job</th><th>Company</th><th>Applied</th><th>Status</th><th>Next interview</th><th /></tr></thead>
          <tbody>
            {apps.map((a) => (
              <tr key={a.application_id}>
                <td><Link to={`/jobs/${a.job_id}`}><strong>{a.title}</strong></Link><div className="muted small">{a.city}</div></td>
                <td>{a.company_name}</td>
                <td>{date(a.applied_at)}</td>
                <td><StatusBadge status={a.status} label={a.status_label} /></td>
                <td>{a.next_interview ? dateTime(a.next_interview) : <span className="muted">—</span>}</td>
                <td><Link className="btn btn-ghost btn-sm" to={`/applications/${a.application_id}`}>Details</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
