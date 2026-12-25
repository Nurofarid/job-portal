import { useEffect, useRef, useState } from 'react';
import { api, openResume } from '../api.js';
import { Empty, ErrorBox, Loading, SuccessBox } from '../components/ui.jsx';
import { date, fileSize } from '../format.js';

export default function SeekerResumes() {
  const [resumes, setResumes] = useState(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef(null);

  const load = () => api('/resumes').then(setResumes).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const upload = async (e) => {
    e.preventDefault();
    setError(''); setMessage('');
    const file = fileInput.current.files[0];
    if (!file) { setError('Please choose a PDF file.'); return; }
    if (file.type !== 'application/pdf') { setError('Only PDF files are accepted.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('The file must be smaller than 5 MB.'); return; }
    const form = new FormData();
    form.append('file', file);
    form.append('title', title);
    setBusy(true);
    try {
      await api('/resumes', { method: 'POST', form });
      setMessage('Resume uploaded.');
      setTitle('');
      fileInput.current.value = '';
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    setError(''); setMessage('');
    try {
      await api(`/resumes/${id}`, { method: 'DELETE' });
      setMessage('Resume deleted.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const view = (id) => openResume(id).catch((e) => setError(e.message));

  return (
    <>
      <h1>My resumes</h1>
      <SuccessBox message={message} />
      <ErrorBox error={error} />
      <form className="card upload" onSubmit={upload}>
        <h2>Upload a new resume</h2>
        <div className="grid-2">
          <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Frontend Developer CV" maxLength={100} /></label>
          <label>PDF file (max 5 MB)<input ref={fileInput} type="file" accept="application/pdf" /></label>
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button>
      </form>
      {resumes === null ? <Loading /> : resumes.length === 0 ? (
        <Empty>No resumes yet. Upload one to start applying.</Empty>
      ) : (
        <table className="table card">
          <thead><tr><th>Title</th><th>File</th><th>Size</th><th>Uploaded</th><th>Used in</th><th /></tr></thead>
          <tbody>
            {resumes.map((r) => (
              <tr key={r.resume_id}>
                <td><strong>{r.title}</strong></td>
                <td className="muted">{r.original_name}</td>
                <td>{fileSize(r.size_bytes)}</td>
                <td>{date(r.uploaded_at)}</td>
                <td>{r.used_in_applications} application(s)</td>
                <td className="actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => view(r.resume_id)}>View</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(r.resume_id)}
                    disabled={r.used_in_applications > 0} title={r.used_in_applications > 0 ? 'Used in an application' : ''}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
