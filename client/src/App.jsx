import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Protected } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import Jobs from './pages/Jobs.jsx';
import JobDetail from './pages/JobDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import SeekerProfile from './pages/SeekerProfile.jsx';
import SeekerResumes from './pages/SeekerResumes.jsx';
import SeekerApplications from './pages/SeekerApplications.jsx';
import ApplicationDetail from './pages/ApplicationDetail.jsx';
import EmployerJobs from './pages/EmployerJobs.jsx';
import PostJob from './pages/PostJob.jsx';
import Applicants from './pages/Applicants.jsx';
import Interviews from './pages/Interviews.jsx';
import Reports from './pages/Reports.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/jobs/:id" element={<JobDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/seeker/profile" element={<Protected role="job_seeker"><SeekerProfile /></Protected>} />
        <Route path="/seeker/resumes" element={<Protected role="job_seeker"><SeekerResumes /></Protected>} />
        <Route path="/seeker/applications" element={<Protected role="job_seeker"><SeekerApplications /></Protected>} />
        <Route path="/applications/:id" element={<Protected><ApplicationDetail /></Protected>} />

        <Route path="/employer/jobs" element={<Protected role="employer"><EmployerJobs /></Protected>} />
        <Route path="/employer/jobs/new" element={<Protected role="employer"><PostJob /></Protected>} />
        <Route path="/employer/jobs/:id/applicants" element={<Protected role="employer"><Applicants /></Protected>} />
        <Route path="/employer/interviews" element={<Protected role="employer"><Interviews /></Protected>} />
        <Route path="/employer/reports" element={<Protected role="employer"><Reports /></Protected>} />

        <Route path="*" element={<div className="card"><h1>Page not found</h1></div>} />
      </Route>
    </Routes>
  );
}
