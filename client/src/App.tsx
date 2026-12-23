import { lazy, Suspense, useLayoutEffect } from 'react';
import { BrowserRouter, useLocation, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AuthLayout } from './components/layout/AuthLayout';
import { AuthProvider } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';

import { WorkoutSummaryPage } from './pages/WorkoutSummaryPage';

const CombatPage = lazy(() => import('./pages/CombatPage'));
const AppLayout = lazy(async () => ({
  default: (await import('./components/layout/AppLayout')).AppLayout,
}));
const DashboardPage = lazy(async () => ({
  default: (await import('./pages/DashboardPage')).DashboardPage,
}));
const ClashPage = lazy(async () => ({ default: (await import('./pages/PlayPages')).ClashPage }));
const HistoryPage = lazy(async () => ({
  default: (await import('./pages/HistoryPage')).HistoryPage,
}));
const SettingsPage = lazy(async () => ({
  default: (await import('./pages/ProfilePage')).SettingsPage,
}));
const ProfilePage = lazy(async () => ({
  default: (await import('./pages/ProfilePage')).ProfilePage,
}));
const LeaderboardPage = lazy(async () => ({
  default: (await import('./pages/LeaderboardPage')).LeaderboardPage,
}));
const ActivityPage = lazy(() => import('./pages/ActivityPage'));
const PlayersPage = lazy(async () => ({ default: (await import('./pages/Players')).PlayersPage }));
const PublicProfile = lazy(async () => ({
  default: (await import('./pages/Players')).PublicProfile,
}));
const CampaignPage = lazy(async () => ({
  default: (await import('./pages/CampaignPage')).CampaignPage,
}));
const WorkoutPage = lazy(async () => ({
  default: (await import('./pages/WorkoutPage')).WorkoutPage,
}));

function ScrollToPage() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToPage />
        <Routes>
          <Route path="/" element={<LandingPage />} />

          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <Suspense
                  fallback={
                    <div role="status" className="p-6 text-ink-secondary">
                      Loading REP-CLASH…
                    </div>
                  }
                >
                  <AppLayout />
                </Suspense>
              }
            >
              <Route path="/clash/live" element={<CombatPage />} />
              <Route path="/clash" element={<ClashPage />} />
              <Route path="/campaign" element={<CampaignPage />} />
              <Route path="/missions" element={<Navigate to="/dashboard" replace />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/workout" element={<WorkoutPage />} />
              <Route path="/workout/summary" element={<WorkoutSummaryPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/activity" element={<ActivityPage />} />
              <Route path="/players" element={<PlayersPage />} />
              <Route path="/players/:id" element={<PublicProfile />} />
              <Route path="/players/:id/:list" element={<PlayersPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
