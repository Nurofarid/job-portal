import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, openResume } from '../api.js';
import { Empty, ErrorBox, Loading, StatusBadge } from '../components/ui.jsx';
import { date } from '../format.js';

export default function Applicants() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api(`/employer/jobs/${id}/applications`).then(setData).catch((e) => setError(e.message)); }, [id]);

  if (!data) return error ? <ErrorBox error={error} /> : <Loading />;
  const list = filter ? data.applications.filter((a) => a.status === filter) : data.applications;
  const statuses = [...new Map(data.applications.map((a) => [a.status, a.status_label])).entries()];

  return (
    <>
      <Link to="/employer/jobs" className="small">← Our jobs</Link>
      <h1>Candidates · {data.job.title}</h1>
      <ErrorBox error={error} />
      {data.applications.length === 0 ? <Empty>No one has applied yet.</Empty> : (
        <>
          <div className="row wrap">
            <button type="button" className={`chip ${filter === '' ? 'on' : ''}`} onClick={() => setFilter('')}>All ({data.applications.length})</button>
            {statuses.map(([s, label]) => (
              <button type="button" key={s} className={`chip ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>
                {label} ({data.applications.filter((a) => a.status === s).length})
              </button>
            ))}
          </div>
          <table className="table card">
            <thead><tr><th>Candidate</th><th>Experience</th><th>Skill match</th><th>Applied</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.application_id}>
                  <td><strong>{a.first_name} {a.last_name}</strong><div className="muted small">{a.headline || '—'} · {a.email}</div></td>
                  <td>{a.experience_years} yr</td>
                  <td>{a.matching_skills} / {a.required_skills}</td>
                  <td>{date(a.applied_at)}</td>
                  <td><StatusBadge status={a.status} label={a.status_label} /></td>
                  <td className="actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => openResume(a.resume_id).catch((e) => setError(e.message))}>Resume</button>
                    <Link className="btn btn-primary btn-sm" to={`/applications/${a.application_id}`}>Review</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
