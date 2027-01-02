import { lazy, Suspense, useEffect, useRef } from 'react';
import { createBrowserRouter, Navigate, Outlet, Route, RouterProvider, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { SessionProvider } from '@/screens/session-provider';
import { useSession } from '@/screens/session-context';
import { useApp } from '@/store/app-context';

const LandingScreen = lazy(() => import('@/screens/landing').then((module) => ({ default: module.LandingScreen })));
const LoginScreen = lazy(() => import('@/screens/login').then((module) => ({ default: module.LoginScreen })));
const SignupScreen = lazy(() => import('@/screens/signup').then((module) => ({ default: module.SignupScreen })));
const JourneyScreen = lazy(() => import('@/screens/video-journey').then((module) => ({ default: module.VideoJourney })));
const SeriesScreen = lazy(() => import('@/screens/series').then((module) => ({ default: module.SeriesScreen })));
const VideoLibraryScreen = lazy(() => import('@/screens/video-library').then((module) => ({ default: module.VideoLibraryScreen })));
const SettingsScreen = lazy(() => import('@/screens/settings').then((module) => ({ default: module.SettingsScreen })));
const GuideScreen = lazy(() => import('@/screens/guide').then((module) => ({ default: module.GuideScreen })));
const AdminUsageScreen = lazy(() => import('@/screens/admin-usage').then((module) => ({ default: module.AdminUsageScreen })));
const AdminProvidersScreen = lazy(() => import('@/screens/providers').then((module) => ({ default: module.AdminProvidersScreen })));
const AdminSettingsScreen = lazy(() => import('@/screens/admin-settings').then((module) => ({ default: module.AdminSettingsScreen })));
const NotFoundScreen = lazy(() => import('@/screens/not-found').then((module) => ({ default: module.NotFoundScreen })));

const FALLBACK = <div className="grid min-h-[40vh] place-items-center text-sm text-muted">Loading…</div>;

/** Admin routes are reachable only for users.role = ADMIN (persona 2); members go home. */
function RequireAdmin() {
  const { isAdmin, loading } = useSession();
  if (loading) return FALLBACK;
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />;
}

function SignOut() {
  const { logout } = useApp();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    logout();
  }, [logout]);
  return <div className="text-sm text-muted">Signing out…</div>;
}

function PublicRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingScreen />} />
      <Route path="/login" element={<LoginScreen />} />
      <Route path="/signup" element={<SignupScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function AuthedRoutes() {
  return (
    <SessionProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<LandingScreen />} />
          <Route path="/journey" element={<JourneyScreen />} />
          <Route path="/create" element={<Navigate to="/journey" replace />} />
          <Route path="/series" element={<SeriesScreen />} />
          <Route path="/videos" element={<VideoLibraryScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/guide" element={<GuideScreen />} />
          <Route path="/sign-out" element={<SignOut />} />
          {/* Legacy paths from the workspace-era navigation. */}
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/providers" element={<Navigate to="/admin/providers" replace />} />
          <Route path="/platforms" element={<Navigate to="/settings?tab=social" replace />} />
          {/* FLOW-004: a signed-in visitor to the auth screens goes home instead of hitting the 404. */}
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="/signup" element={<Navigate to="/" replace />} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin/usage" element={<AdminUsageScreen />} />
            <Route path="/admin/providers" element={<AdminProvidersScreen />} />
            <Route path="/admin/settings" element={<AdminSettingsScreen />} />
          </Route>
          <Route path="*" element={<NotFoundScreen />} />
        </Route>
      </Routes>
    </SessionProvider>
  );
}

function AppRoutes() {
  const { isAuthed, checkingSession } = useApp();

  return (
    <Suspense fallback={FALLBACK}>
      {checkingSession ? (
        <div className="grid min-h-screen place-items-center text-sm text-muted">Loading Yippilo Studio…</div>
      ) : isAuthed ? (
        <AuthedRoutes />
      ) : (
        <PublicRoutes />
      )}
    </Suspense>
  );
}

const router = createBrowserRouter([{ path: '*', element: <AppRoutes /> }]);

export default function App() {
  return <RouterProvider router={router} />;
}
