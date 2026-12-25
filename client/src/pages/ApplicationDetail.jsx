// One application: candidate, status history (timeline), interviews.
// Employers can change the status and schedule interviews; candidates can withdraw.
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, openResume } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox, Loading, StatusBadge, SuccessBox, Timeline } from '../components/ui.jsx';
import { date, dateTime } from '../format.js';

function InterviewForm({ applicationId, onDone, setError }) {
  const [f, setF] = useState({ scheduled_at: '', duration_minutes: 60, mode: 'online', location: '', interviewer_name: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      // the input gives local time; convert to a full ISO date for the server
      await api(`/applications/${applicationId}/interviews`, {
        method: 'POST', body: { ...f, scheduled_at: new Date(f.scheduled_at).toISOString() },
      });
      onDone('Interview scheduled.');
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form className="card subtle" onSubmit={submit}>
      <h3>Schedule an interview</h3>
      <div className="grid-2">
        <label>Date and time<input type="datetime-local" value={f.scheduled_at} onChange={set('scheduled_at')} required /></label>
        <label>Duration (minutes)<input type="number" min="15" max="480" value={f.duration_minutes} onChange={set('duration_minutes')} /></label>
        <label>Mode
          <select value={f.mode} onChange={set('mode')}>
            <option value="online">Online</option><option value="onsite">On-site</option><option value="phone">Phone</option>
          </select>
        </label>
        <label>Interviewer<input value={f.interviewer_name} onChange={set('interviewer_name')} /></label>
      </div>
      <label>Location or meeting link<input value={f.location} onChange={set('location')} /></label>
      <button className="btn btn-primary">Schedule</button>
    </form>
  );
}

function InterviewRow({ interview, canEdit, onDone, setError }) {
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ status: interview.status === 'scheduled' ? 'completed' : interview.status, feedback: interview.feedback || '', rating: interview.rating || '' });
  const save = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api(`/interviews/${interview.interview_id}`, { method: 'PATCH', body: f });
      setEditing(false);
      onDone('Interview updated.');
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <li className="interview">
      <div className="row space">
        <div>
          <strong>{dateTime(interview.scheduled_at)}</strong> · {interview.duration_minutes} min · {interview.mode}
          <div className="muted small">{interview.location || 'No location'}{interview.interviewer_name ? ` · with ${interview.interviewer_name}` : ''}</div>
        </div>
        <span className={`badge interview-${interview.status}`}>{interview.status}</span>
      </div>
      {interview.feedback && <div className="note">Feedback: “{interview.feedback}” {interview.rating ? `· ${'★'.repeat(interview.rating)}${'☆'.repeat(5 - interview.rating)}` : ''}</div>}
      {canEdit && !editing && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Update result</button>}
      {editing && (
        <form className="inline-form" onSubmit={save}>
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
          </select>
          <select value={f.rating} onChange={(e) => setF({ ...f, rating: e.target.value })}>
            <option value="">No rating</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
          </select>
          <input value={f.feedback} onChange={(e) => setF({ ...f, feedback: e.target.value })} placeholder="Feedback" />
          <button className="btn btn-primary btn-sm">Save</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
        </form>
      )}
    </li>
  );
}

export default function ApplicationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [app, setApp] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [showInterview, setShowInterview] = useState(false);
  const isEmployer = user?.role === 'employer';

  const load = useCallback(() => api(`/applications/${id}`).then(setApp).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);

  const done = async (msg) => { setMessage(msg); setShowInterview(false); await load(); };

  const changeStatus = async (status) => {
    setError(''); setMessage('');
    try {
      await api(`/applications/${id}/status`, { method: 'PATCH', body: { status, note } });
      setNote('');
      await done(status === 'withdrawn' ? 'Application withdrawn.' : 'Status updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!app) return error ? <ErrorBox error={error} /> : <Loading />;
  const canSchedule = isEmployer && ['under_review', 'interview'].includes(app.status);

  return (
    <>
      <Link to={isEmployer ? `/employer/jobs/${app.job_id}/applicants` : '/seeker/applications'} className="small">← Back</Link>
      <div className="row space wrap">
        <h1>{isEmployer ? `${app.first_name} ${app.last_name}` : app.title}</h1>
        <StatusBadge status={app.status} label={app.status_label} />
      </div>
      <p className="muted">
        {isEmployer ? <>Applied for <Link to={`/jobs/${app.job_id}`}>{app.title}</Link></> : <>{app.company_name} · {app.city}</>}
        {' · '}applied {date(app.applied_at)}
      </p>
      <SuccessBox message={message} />
      <ErrorBox error={error} />

      <div className="with-sidebar reverse">
        <div>
          <section className="card">
            <h2>Candidate</h2>
            <p><strong>{app.first_name} {app.last_name}</strong> — {app.headline || 'No headline'}</p>
            <p className="muted">{app.email}{app.phone ? ` · ${app.phone}` : ''}{app.seeker_city ? ` · ${app.seeker_city}` : ''}</p>
            <p>{app.experience_years} year(s) of experience{app.education ? ` · ${app.education}` : ''}</p>
            {app.about && <p className="pre">{app.about}</p>}
            {app.skills.length > 0 && <div className="tags">{app.skills.map((s) => <span className="tag tag-skill" key={s}>{s}</span>)}</div>}
            <p>
              Resume: <strong>{app.resume_title}</strong>{' '}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => openResume(app.resume_id).catch((e) => setError(e.message))}>Open PDF</button>
            </p>
            {app.cover_letter && (<><h3>Cover letter</h3><p className="pre">{app.cover_letter}</p></>)}
          </section>

          <section className="card">
            <div className="row space">
              <h2>Interviews</h2>
              {canSchedule && !showInterview && <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowInterview(true)}>+ Schedule interview</button>}
            </div>
            {showInterview && <InterviewForm applicationId={app.application_id} onDone={done} setError={setError} />}
            {app.interviews.length === 0 ? <p className="muted">No interviews yet.</p> : (
              <ul className="interviews">
                {app.interviews.map((i) => <InterviewRow key={i.interview_id} interview={i} canEdit={isEmployer} onDone={done} setError={setError} />)}
              </ul>
            )}
          </section>
        </div>

        <aside>
          {app.allowed_next.length > 0 && (
            <section className="card">
              <h2>{isEmployer ? 'Change status' : 'Actions'}</h2>
              <label>Note (optional)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder={isEmployer ? 'e.g. Strong portfolio' : 'Reason'} /></label>
              <div className="stack">
                {app.allowed_next.map((s) => (
                  <button key={s.status} type="button" onClick={() => changeStatus(s.status)}
                    className={`btn full ${['rejected', 'withdrawn'].includes(s.status) ? 'btn-danger' : 'btn-primary'}`}>
                    {s.status === 'withdrawn' ? 'Withdraw application' : `Move to: ${s.label}`}
                  </button>
                ))}
              </div>
            </section>
          )}
          <section className="card">
            <h2>Status history</h2>
            <Timeline history={app.history} />
          </section>
        </aside>
      </div>
    </>
  );
}
