import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function Home() {
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => { api('/stats').then(setStats).catch(() => {}); }, []);
  const search = (e) => { e.preventDefault(); navigate(`/jobs${q ? `?q=${encodeURIComponent(q)}` : ''}`); };

  return (
    <>
      <section className="hero">
        <h1>Find your next job in Kyrgyzstan</h1>
        <p>Job seekers apply in a few clicks. Employers post vacancies, review candidates and track interviews.</p>
        <form className="hero-search" onSubmit={search}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Job title, keyword or company" aria-label="Search jobs" />
          <button className="btn btn-primary" type="submit">Search jobs</button>
        </form>
        {!user && (
          <div className="hero-links">
            <Link to="/register?type=seeker">I'm looking for a job →</Link>
            <Link to="/register?type=company">I'm hiring →</Link>
          </div>
        )}
      </section>
      {stats && (
        <section className="stats">
          <div className="stat"><b>{stats.open_jobs}</b><span>open jobs</span></div>
          <div className="stat"><b>{stats.companies}</b><span>companies</span></div>
          <div className="stat"><b>{stats.job_seekers}</b><span>job seekers</span></div>
          <div className="stat"><b>{stats.applications}</b><span>applications</span></div>
        </section>
      )}
    </>
  );
}
