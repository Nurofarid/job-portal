import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Empty, ErrorBox, Loading } from '../components/ui.jsx';
import { dateTime } from '../format.js';

export default function Interviews() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/interviews').then(setList).catch((e) => setError(e.message)); }, []);

  return (
    <>
      <h1>Interviews</h1>
      <ErrorBox error={error} />
      {list === null ? <Loading /> : list.length === 0 ? (
        <Empty>No interviews yet. Schedule one from a candidate's page.</Empty>
      ) : (
        <table className="table card">
          <thead><tr><th>When</th><th>Candidate</th><th>Job</th><th>Mode</th><th>Status</th><th>Rating</th><th /></tr></thead>
          <tbody>
            {list.map((i) => (
              <tr key={i.interview_id}>
                <td>{dateTime(i.scheduled_at)}<div className="muted small">{i.duration_minutes} min</div></td>
                <td>{i.candidate}</td>
                <td>{i.title}</td>
                <td>{i.mode}</td>
                <td><span className={`badge interview-${i.status}`}>{i.status}</span></td>
                <td>{i.rating ? `${i.rating} / 5` : '—'}</td>
                <td><Link className="btn btn-ghost btn-sm" to={`/applications/${i.application_id}`}>Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
