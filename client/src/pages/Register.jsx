import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox } from '../components/ui.jsx';

const EMPTY = {
  email: '', password: '', first_name: '', last_name: '', phone: '', city: '', headline: '', experience_years: '0',
  full_name: '', position: '', company_name: '', industry: '', website: '', description: '',
};

export default function Register() {
  const [params, setParams] = useSearchParams();
  const type = params.get('type') === 'company' ? 'company' : 'seeker';
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const data = await api(`/auth/register/${type}`, { method: 'POST', body: form });
      await login(data.token);
      navigate(type === 'company' ? '/employer/jobs' : '/seeker/profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="narrow card">
      <h1>Create an account</h1>
      <div className="tabs" role="tablist">
        <button type="button" className={type === 'seeker' ? 'active' : ''} onClick={() => setParams({ type: 'seeker' })}>I'm a job seeker</button>
        <button type="button" className={type === 'company' ? 'active' : ''} onClick={() => setParams({ type: 'company' })}>I'm an employer</button>
      </div>
      <ErrorBox error={error} />
      <form onSubmit={submit}>
        <div className="grid-2">
          <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
          <label>Password (min 6 characters)<input type="password" minLength={6} value={form.password} onChange={set('password')} required /></label>
        </div>
        {type === 'seeker' ? (
          <>
            <div className="grid-2">
              <label>First name<input value={form.first_name} onChange={set('first_name')} required /></label>
              <label>Last name<input value={form.last_name} onChange={set('last_name')} required /></label>
              <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
              <label>City<input value={form.city} onChange={set('city')} /></label>
            </div>
            <label>Headline<input value={form.headline} onChange={set('headline')} placeholder="e.g. Junior Frontend Developer" /></label>
            <label>Years of experience<input type="number" min="0" max="60" value={form.experience_years} onChange={set('experience_years')} /></label>
          </>
        ) : (
          <>
            <h3>Your company</h3>
            <div className="grid-2">
              <label>Company name<input value={form.company_name} onChange={set('company_name')} required /></label>
              <label>Industry<input value={form.industry} onChange={set('industry')} /></label>
              <label>City<input value={form.city} onChange={set('city')} /></label>
              <label>Website<input type="url" value={form.website} onChange={set('website')} placeholder="https://" /></label>
            </div>
            <label>About the company<textarea rows="3" value={form.description} onChange={set('description')} /></label>
            <h3>You (the recruiter)</h3>
            <div className="grid-2">
              <label>Full name<input value={form.full_name} onChange={set('full_name')} required /></label>
              <label>Position<input value={form.position} onChange={set('position')} placeholder="e.g. HR Manager" /></label>
            </div>
          </>
        )}
        <button className="btn btn-primary full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
    </div>
  );
}
