// Small reusable pieces of the interface.
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export function StatusBadge({ status, label }) {
  return <span className={`badge status-${status}`}>{label || status}</span>;
}

export function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="alert alert-error" role="alert">{error}</div>;
}

export function SuccessBox({ message }) {
  if (!message) return null;
  return <div className="alert alert-success" role="status">{message}</div>;
}

export function Loading() {
  return <p className="muted">Loading…</p>;
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}

// Shows the page only to a logged-in user with the right role.
export function Protected({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

// Timeline of application status changes (the history table).
export function Timeline({ history }) {
  return (
    <ol className="timeline">
      {history.map((h) => (
        <li key={h.history_id} className={`timeline-item status-${h.new_status}`}>
          <div className="timeline-dot" />
          <div>
            <strong>{h.new_label}</strong>
            {h.old_status && <span className="muted"> (from {h.old_status.replace('_', ' ')})</span>}
            <div className="muted small">
              {new Date(h.changed_at).toLocaleString('en-GB')} · by {h.changed_by_name}
              {h.changed_by_role === 'employer' ? ' (employer)' : ' (candidate)'}
            </div>
            {h.note && <div className="note">“{h.note}”</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
