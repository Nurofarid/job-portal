import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorBox, Loading } from '../components/ui.jsx';
import { MODE_LABELS, TYPE_LABELS } from '../format.js';

export default function PostJob() {
  const navigate = useNavigate();
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState(new Set());
  const [f, setF] = useState({
    title: '', description: '', city: '', category_id: '', employment_type: 'full_time', work_mode: 'onsite',
    salary_min: '', salary_max: '', experience_required: '0', deadline: '',
  });
  useEffect(() => { api('/meta').then(setMeta).catch((e) => setError(e.message)); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (id) => { const n = new Set(chosen); if (n.has(id)) n.delete(id); else n.add(id); setChosen(n); };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (f.salary_min && f.salary_max && Number(f.salary_max) < Number(f.salary_min)) {
      setError('Maximum salary must be greater than or equal to minimum salary.');
      return;
    }
    try {
      await api('/jobs', { method: 'POST', body: { ...f, skill_ids: [...chosen] } });
      navigate('/employer/jobs');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!meta) return error ? <ErrorBox error={error} /> : <Loading />;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form className="card" onSubmit={submit}>
      <h1>Post a job</h1>
      <ErrorBox error={error} />
      <label>Job title<input value={f.title} onChange={set('title')} required maxLength={150} /></label>
      <label>Description<textarea rows="6" value={f.description} onChange={set('description')} required /></label>
      <div className="grid-3">
        <label>City<input value={f.city} onChange={set('city')} required /></label>
        <label>Category
          <select value={f.category_id} onChange={set('category_id')} required>
            <option value="">Choose…</option>
            {meta.categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
          </select>
        </label>
        <label>Employment type
          <select value={f.employment_type} onChange={set('employment_type')}>
            {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Work mode
          <select value={f.work_mode} onChange={set('work_mode')}>
            {Object.entries(MODE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Salary from (USD)<input type="number" min="0" value={f.salary_min} onChange={set('salary_min')} /></label>
        <label>Salary to (USD)<input type="number" min="0" value={f.salary_max} onChange={set('salary_max')} /></label>
        <label>Experience required (years)<input type="number" min="0" max="60" value={f.experience_required} onChange={set('experience_required')} /></label>
        <label>Application deadline<input type="date" min={today} value={f.deadline} onChange={set('deadline')} /></label>
      </div>
      <fieldset className="skills-picker">
        <legend>Required skills ({chosen.size})</legend>
        {meta.skills.map((s) => (
          <label key={s.skill_id} className={`chip ${chosen.has(s.skill_id) ? 'on' : ''}`}>
            <input type="checkbox" checked={chosen.has(s.skill_id)} onChange={() => toggle(s.skill_id)} />{s.name}
          </label>
        ))}
      </fieldset>
      <button className="btn btn-primary">Publish job</button>
    </form>
  );
}
