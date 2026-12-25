import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorBox, Empty, Loading } from '../components/ui.jsx';
import { MODE_LABELS, TYPE_LABELS, salary, timeAgo } from '../format.js';

const FILTERS = ['q', 'city', 'category_id', 'employment_type', 'work_mode', 'salary_min', 'skill_id', 'sort'];

export default function Jobs() {
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState(() => Object.fromEntries(FILTERS.map((k) => [k, params.get(k) || ''])));
  const [meta, setMeta] = useState(null);
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/meta').then(setMeta).catch((e) => setError(e.message)); }, []);

  // reload the list whenever the filters in the address bar change
  useEffect(() => {
    setJobs(null);
    api(`/jobs?${params.toString()}`).then(setJobs).catch((e) => { setError(e.message); setJobs([]); });
  }, [params]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const apply = (e) => {
    e.preventDefault();
    setError('');
    setParams(Object.fromEntries(Object.entries(form).filter(([, v]) => v !== '')));
  };
  const reset = () => { setForm(Object.fromEntries(FILTERS.map((k) => [k, '']))); setParams({}); };

  return (
    <div className="with-sidebar">
      <form className="card filters" onSubmit={apply}>
        <h2>Search & filter</h2>
        <label>Keyword<input value={form.q} onChange={set('q')} placeholder="e.g. developer" /></label>
        <label>City
          <select value={form.city} onChange={set('city')}>
            <option value="">Any city</option>
            {meta?.cities.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Category
          <select value={form.category_id} onChange={set('category_id')}>
            <option value="">Any category</option>
            {meta?.categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
          </select>
        </label>
        <label>Employment type
          <select value={form.employment_type} onChange={set('employment_type')}>
            <option value="">Any type</option>
            {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Work mode
          <select value={form.work_mode} onChange={set('work_mode')}>
            <option value="">Any mode</option>
            {Object.entries(MODE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Skill
          <select value={form.skill_id} onChange={set('skill_id')}>
            <option value="">Any skill</option>
            {meta?.skills.map((s) => <option key={s.skill_id} value={s.skill_id}>{s.name}</option>)}
          </select>
        </label>
        <label>Minimum salary (USD / month)
          <input type="number" min="0" step="50" value={form.salary_min} onChange={set('salary_min')} placeholder="e.g. 800" />
        </label>
        <label>Sort by
          <select value={form.sort} onChange={set('sort')}>
            <option value="">Newest first</option>
            <option value="salary">Highest salary</option>
          </select>
        </label>
        <div className="row">
          <button className="btn btn-primary" type="submit">Apply filters</button>
          <button className="btn btn-ghost" type="button" onClick={reset}>Clear</button>
        </div>
      </form>

      <section>
        <ErrorBox error={error} />
        {jobs === null ? <Loading /> : (
          <>
            <p className="muted">{jobs.length} job{jobs.length === 1 ? '' : 's'} found</p>
            {jobs.length === 0 && <Empty>No jobs match these filters. Try removing some of them.</Empty>}
            <div className="job-list">
              {jobs.map((j) => (
                <Link to={`/jobs/${j.job_id}`} key={j.job_id} className="card job-card">
                  <div className="job-card-head">
                    <h3>{j.title}</h3>
                    <span className="salary">{salary(j.salary_min, j.salary_max)}</span>
                  </div>
                  <div className="muted">{j.company_name} · {j.city} · {j.category_name}</div>
                  <div className="tags">
                    <span className="tag">{TYPE_LABELS[j.employment_type]}</span>
                    <span className="tag">{MODE_LABELS[j.work_mode]}</span>
                    {j.skills.map((s) => <span key={s.skill_id} className="tag tag-skill">{s.name}</span>)}
                  </div>
                  <div className="muted small">Posted {timeAgo(j.created_at)} · {j.applications_count} applicant{j.applications_count === 1 ? '' : 's'}</div>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
