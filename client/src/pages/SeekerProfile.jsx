import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { ErrorBox, Loading, SuccessBox } from '../components/ui.jsx';

export default function SeekerProfile() {
  const [form, setForm] = useState(null);
  const [skills, setSkills] = useState([]);
  const [chosen, setChosen] = useState(new Set());
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([api('/seekers/me'), api('/meta')])
      .then(([profile, meta]) => {
        setForm(profile);
        setSkills(meta.skills);
        setChosen(new Set(profile.skills.map((s) => s.skill_id)));
      })
      .catch((e) => setError(e.message));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggle = (id) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id); else next.add(id);
    setChosen(next);
  };

  const save = async (e) => {
    e.preventDefault();
    setError(''); setMessage('');
    try {
      const updated = await api('/seekers/me', { method: 'PUT', body: { ...form, skill_ids: [...chosen] } });
      setForm(updated);
      setMessage('Profile saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!form) return error ? <ErrorBox error={error} /> : <Loading />;
  return (
    <form className="card" onSubmit={save}>
      <h1>My profile</h1>
      <p className="muted">Employers see this profile when you apply. Signed in as {form.email}.</p>
      <SuccessBox message={message} />
      <ErrorBox error={error} />
      <div className="grid-2">
        <label>First name<input value={form.first_name || ''} onChange={set('first_name')} required /></label>
        <label>Last name<input value={form.last_name || ''} onChange={set('last_name')} required /></label>
        <label>Phone<input value={form.phone || ''} onChange={set('phone')} /></label>
        <label>City<input value={form.city || ''} onChange={set('city')} /></label>
        <label>Headline<input value={form.headline || ''} onChange={set('headline')} /></label>
        <label>Years of experience<input type="number" min="0" max="60" value={form.experience_years ?? 0} onChange={set('experience_years')} /></label>
      </div>
      <label>Education<input value={form.education || ''} onChange={set('education')} placeholder="e.g. AUCA, B.S. Software Engineering" /></label>
      <label>About me<textarea rows="4" value={form.about || ''} onChange={set('about')} /></label>
      <fieldset className="skills-picker">
        <legend>Skills ({chosen.size} selected)</legend>
        {skills.map((s) => (
          <label key={s.skill_id} className={`chip ${chosen.has(s.skill_id) ? 'on' : ''}`}>
            <input type="checkbox" checked={chosen.has(s.skill_id)} onChange={() => toggle(s.skill_id)} />
            {s.name}
          </label>
        ))}
      </fieldset>
      <button className="btn btn-primary">Save profile</button>
    </form>
  );
}
