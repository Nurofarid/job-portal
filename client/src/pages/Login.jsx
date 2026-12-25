import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ErrorBox } from '../components/ui.jsx';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await api('/auth/login', { method: 'POST', body: { email, password } });
      await login(data.token);
      const home = data.user.role === 'employer' ? '/employer/jobs' : '/jobs';
      navigate(location.state?.from || home, { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="narrow card">
      <h1>Log in</h1>
      <ErrorBox error={error} />
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        <button className="btn btn-primary full">Log in</button>
      </form>
      <p className="muted">No account yet? <Link to="/register">Sign up</Link></p>
    </div>
  );
}
