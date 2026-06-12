import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import LoadingSpinner from './components/ui/LoadingSpinner';
import AppLayout from './components/layout/AppLayout';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import ProjectImport from './pages/ProjectImport';
import ProjectDetails from './pages/ProjectDetails';
import Scans from './pages/Scans';
import ScanDetails from './pages/ScanDetails';
import Findings from './pages/Findings';
import FindingDetails from './pages/FindingDetails';
import RouteMap from './pages/RouteMap';
import DataModels from './pages/DataModels';
import TestLab from './pages/TestLab';
import PatchCenter from './pages/PatchCenter';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

function Protected({ children }) {
  const { status } = useAuth();
  if (status === 'loading') return <LoadingSpinner full label="Authenticating…" />;
  if (status === 'guest') return <Navigate to="/login" replace />;
  return children;
}

function GuestOnly({ children }) {
  const { status } = useAuth();
  if (status === 'loading') return <LoadingSpinner full />;
  if (status === 'authed') return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />

      <Route
        element={
          <Protected>
            <AppLayout />
          </Protected>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/import" element={<ProjectImport />} />
        <Route path="/projects/:id" element={<ProjectDetails />} />
        <Route path="/projects/:id/routes" element={<RouteMap />} />
        <Route path="/projects/:id/models" element={<DataModels />} />
        <Route path="/projects/:id/test-lab" element={<TestLab />} />
        <Route path="/projects/:id/patches" element={<PatchCenter />} />
        <Route path="/scans" element={<Scans />} />
        <Route path="/scans/:id" element={<ScanDetails />} />
        <Route path="/findings" element={<Findings />} />
        <Route path="/findings/:id" element={<FindingDetails />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
