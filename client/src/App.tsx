import { ClashPage, MissionsPage } from './pages/PlayPages';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { lazy, Suspense, useLayoutEffect } from 'react';
import { BrowserRouter, useLocation, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { AuthLayout } from './components/layout/AuthLayout';
import { AuthProvider } from './context/AuthContext';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { SignupPage } from './pages/SignupPage';

import { WorkoutSummaryPage } from './pages/WorkoutSummaryPage';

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
            <Route element={<AppLayout />}>
              <Route path="/clash" element={<ClashPage />} />
              <Route path="/missions" element={<MissionsPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route
                path="/workout"
                element={
                  <Suspense fallback={<p role="status">Loading workout…</p>}>
                    <WorkoutPage />
                  </Suspense>
                }
              />
              <Route path="/workout/summary" element={<WorkoutSummaryPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
