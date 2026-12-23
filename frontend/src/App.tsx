import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { Layout } from './components/Layout';
import { Empty, ErrorNotice, Loading } from './components/ui';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { StaffPage } from './pages/StaffPage';
import { RoomsPage } from './pages/RoomsPage';
import { ExamsPage } from './pages/ExamsPage';
import { DraftPage } from './pages/DraftPage';
import { PublishedPage } from './pages/PublishedPage';
function Protected() {
  const auth = useAuth();
  if (auth.loading) return <Loading label="Checking your session…" />;
  if (auth.error) return <div className="session-error"><ErrorNotice error={auth.error} retry={auth.retry} /></div>;
  return auth.user ? <Outlet /> : <Navigate to="/login" replace />;
}
function Coordinator() { return useAuth().user?.role === 'COORDINATOR' ? <Outlet /> : <Navigate to="/my-duties" replace />; }
function StaffDuties() { return useAuth().user?.role === 'STAFF' ? <PublishedPage staffView /> : <Navigate to="/published" replace />; }
export function App() {
  return <AuthProvider><Routes><Route path="/login" element={<LoginPage />} /><Route element={<Protected />}><Route element={<Layout />}><Route element={<Coordinator />}><Route path="/" element={<OverviewPage />} /><Route path="/staff" element={<StaffPage />} /><Route path="/rooms" element={<RoomsPage />} /><Route path="/exams" element={<ExamsPage />} /><Route path="/draft" element={<DraftPage />} /><Route path="/published" element={<PublishedPage />} /></Route><Route path="/my-duties" element={<StaffDuties />} /><Route path="*" element={<Empty title="This page isn’t in your workspace" description="Choose a page from the navigation to continue." />} /></Route></Route></Routes></AuthProvider>;
}
