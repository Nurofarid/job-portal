import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = () => { logout(); navigate('/'); };

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand"><span className="brand-mark">JP</span> JobPortal KG</Link>
          <nav className="nav">
            <NavLink to="/jobs">Find jobs</NavLink>
            {user?.role === 'job_seeker' && (
              <>
                <NavLink to="/seeker/applications">My applications</NavLink>
                <NavLink to="/seeker/resumes">Resumes</NavLink>
                <NavLink to="/seeker/profile">Profile</NavLink>
              </>
            )}
            {user?.role === 'employer' && (
              <>
                <NavLink to="/employer/jobs">Our jobs</NavLink>
                <NavLink to="/employer/interviews">Interviews</NavLink>
                <NavLink to="/employer/reports">Reports</NavLink>
              </>
            )}
          </nav>
          <div className="nav-user">
            {user ? (
              <>
                <span className="who">
                  {user.name}
                  <small>{user.role === 'employer' ? user.company_name : 'Job seeker'}</small>
                </span>
                <button type="button" className="btn btn-ghost" onClick={signOut}>Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">Log in</Link>
                <Link to="/register" className="btn btn-primary">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container">JobPortal KG · AUCA Databases project · PostgreSQL + Node.js + React</div>
      </footer>
    </>
  );
}
