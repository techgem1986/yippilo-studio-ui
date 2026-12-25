import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { apiMode } from '@/api/transport';
import { AppShell } from '@/components/layout/app-shell';
import { useApp } from '@/store/app-context';

const HttpModeScreen = lazy(() => import('@/screens/http-mode').then((module) => ({ default: module.HttpModeScreen })));
const AnalyticsScreen = lazy(() => import('@/screens/analytics').then((module) => ({ default: module.AnalyticsScreen })));
const AutomationScreen = lazy(() => import('@/screens/automation').then((module) => ({ default: module.AutomationScreen })));
const BillingScreen = lazy(() => import('@/screens/billing').then((module) => ({ default: module.BillingScreen })));
const CalendarScreen = lazy(() => import('@/screens/calendar').then((module) => ({ default: module.CalendarScreen })));
const DashboardScreen = lazy(() => import('@/screens/dashboard').then((module) => ({ default: module.DashboardScreen })));
const EditorScreen = lazy(() => import('@/screens/editor').then((module) => ({ default: module.EditorScreen })));
const LoginScreen = lazy(() => import('@/screens/login').then((module) => ({ default: module.LoginScreen })));
const PlatformsScreen = lazy(() => import('@/screens/platforms').then((module) => ({ default: module.PlatformsScreen })));
const ProvidersScreen = lazy(() => import('@/screens/providers').then((module) => ({ default: module.ProvidersScreen })));
const ScriptsScreen = lazy(() => import('@/screens/scripts').then((module) => ({ default: module.ScriptsScreen })));
const SeriesScreen = lazy(() => import('@/screens/series').then((module) => ({ default: module.SeriesScreen })));
const SettingsScreen = lazy(() => import('@/screens/settings').then((module) => ({ default: module.SettingsScreen })));
const VideosScreen = lazy(() => import('@/screens/videos').then((module) => ({ default: module.VideosScreen })));

export default function App() {
  const { isAuthed } = useApp();

  if (!isAuthed) {
    return (
      <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading Yippilo Studio…</div>}>
        <LoginScreen />
      </Suspense>
    );
  }

  // HTTP mode never renders mock-backed screens: each feature screen is migrated to the backend in
  // its own implementation phase, so unmigrated functionality is explicitly unavailable.
  if (apiMode === 'http') {
    return (
      <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading Yippilo Studio…</div>}>
        <HttpModeScreen />
      </Suspense>
    );
  }

  return (
    <BrowserRouter>
      <Suspense fallback={<div className="grid min-h-[50vh] place-items-center text-sm text-muted">Loading screen…</div>}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardScreen />} />
            <Route path="/series" element={<SeriesScreen />} />
            <Route path="/scripts" element={<ScriptsScreen />} />
            <Route path="/videos" element={<VideosScreen />} />
            <Route path="/editor" element={<EditorScreen />} />
            <Route path="/platforms" element={<PlatformsScreen />} />
            <Route path="/calendar" element={<CalendarScreen />} />
            <Route path="/automation" element={<AutomationScreen />} />
            <Route path="/providers" element={<ProvidersScreen />} />
            <Route path="/billing" element={<BillingScreen />} />
            <Route path="/analytics" element={<AnalyticsScreen />} />
            <Route path="/settings" element={<SettingsScreen />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
