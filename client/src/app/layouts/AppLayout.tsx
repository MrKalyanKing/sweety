import { Suspense, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { Activity, ChartNoAxesCombined, LogOut, Droplets, UsersRound } from 'lucide-react';
import { useAuth } from '../../features/authentication/hooks/useAuth';
import { Button } from '../../shared/components/Button';
import { ErrorBanner, PageSkeleton } from '../../shared/components/Feedback';
import { apiErrorMessage } from '../../lib/axios';
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Droplets size={22} />
      </span>
      <span>
        sweety<span className="brand-dot">.</span>
        <small>glucose journal</small>
      </span>
    </div>
  );
}
export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <span className="sidebar-label">Workspace</span>
        <nav className="side-nav glass" aria-label="Main navigation">
          {user?.role === 'doctor' ? (
            <NavLink to="/doctor">
              <UsersRound size={20} /> Patients
            </NavLink>
          ) : (
            <>
              <NavLink to="/readings">
                <Activity size={20} /> Journal
              </NavLink>
              <NavLink to="/reports">
                <ChartNoAxesCombined size={20} /> Reports
              </NavLink>
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="avatar">{user?.name.slice(0, 2).toUpperCase()}</div>
          <div className="profile">
            <strong>{user?.name}</strong>
            <small>{user?.role === 'doctor' ? 'Doctor workspace' : 'Personal journal'}</small>
          </div>
          <Button variant="quiet" busy={busy} aria-label="Sign out" onClick={signOut}>
            <LogOut size={18} />
          </Button>
        </div>
      </aside>
      <main className="main-content">
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
