import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { apiMode } from '@/api/transport';
import { AppShell } from '@/components/layout/app-shell';
import { HttpRoutes } from '@/screens/http-routes';
import { HttpWorkspaceProvider } from '@/screens/http-workspace-provider';
import { MockMediaUnavailable, NotFoundScreen } from '@/screens/not-found';
import { useApp } from '@/store/app-context';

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
const VideoJourney = lazy(() => import('@/screens/video-journey').then((module) => ({ default: module.VideoJourney })));

export default function App() {
  const { isAuthed, db } = useApp();

  if (!isAuthed) {
    return (
      <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading Yippilo Studio…</div>}>
        <LoginScreen />
      </Suspense>
    );
  }

  // Both transports share the same AppShell layout and route table. In HTTP mode only screens
  // backed by the Spring Boot API are rendered; unmigrated routes show an explicit placeholder
  // instead of mock data.
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="grid min-h-[50vh] place-items-center text-sm text-muted">Loading screen…</div>}>
        {apiMode === 'http' ? (
          <HttpWorkspaceProvider>
            <HttpRoutes />
          </HttpWorkspaceProvider>
        ) : (
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<DashboardScreen />} />
              <Route path="/series" element={<SeriesScreen />} />
              <Route path="/scripts" element={<ScriptsScreen />} />
              <Route path="/videos" element={<VideosScreen />} />
              <Route path="/journey" element={<VideoJourney key={db.activeWorkspaceId} workspaceId={db.activeWorkspaceId} />} />
              <Route path="/editor" element={<EditorScreen />} />
              <Route path="/platforms" element={<PlatformsScreen />} />
              <Route path="/calendar" element={<CalendarScreen />} />
              <Route path="/automation" element={<AutomationScreen />} />
              <Route path="/providers" element={<ProvidersScreen />} />
              <Route path="/billing" element={<BillingScreen />} />
              <Route path="/analytics" element={<AnalyticsScreen />} />
              <Route path="/settings" element={<SettingsScreen />} />
              <Route path="/media" element={<MockMediaUnavailable />} />
              <Route path="*" element={<NotFoundScreen />} />
            </Route>
          </Routes>
        )}
      </Suspense>
    </BrowserRouter>
  );
}
