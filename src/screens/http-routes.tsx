import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { NotFoundScreen } from './not-found';
import { HttpSettingsScreen } from './http-settings';
import { useHttpWorkspace } from './http-workspace-context';

const HttpSeriesScreen = lazy(() =>
  import('./http-series').then((module) => ({ default: module.HttpSeriesScreen })),
);
const HttpScriptsScreen = lazy(() =>
  import('./http-scripts').then((module) => ({ default: module.HttpScriptsScreen })),
);
const HttpProvidersScreen = lazy(() =>
  import('./http-providers').then((module) => ({ default: module.HttpProvidersScreen })),
);
const HttpMediaScreen = lazy(() =>
  import('./http-media').then((module) => ({ default: module.HttpMediaScreen })),
);
const HttpVideosScreen = lazy(() =>
  import('./http-videos').then((module) => ({ default: module.HttpVideosScreen })),
);
const VideoJourney = lazy(() =>
  import('./video-journey').then((module) => ({ default: module.VideoJourney })),
);
const HttpEditorScreen = lazy(() =>
  import('./http-editor').then((module) => ({ default: module.HttpEditorScreen })),
);
const HttpPlatformsScreen = lazy(() =>
  import('./http-platforms').then((module) => ({ default: module.HttpPlatformsScreen })),
);
const HttpPublishingScreen = lazy(() =>
  import('./http-publishing').then((module) => ({ default: module.HttpPublishingScreen })),
);
const HttpAutomationScreen = lazy(() =>
  import('./http-automation').then((module) => ({ default: module.HttpAutomationScreen })),
);
const HttpDashboardScreen = lazy(() =>
  import('./http-dashboard').then((module) => ({ default: module.HttpDashboardScreen })),
);
const HttpBillingScreen = lazy(() =>
  import('./http-billing').then((module) => ({ default: module.HttpBillingScreen })),
);
const HttpAnalyticsScreen = lazy(() =>
  import('./http-analytics').then((module) => ({ default: module.HttpAnalyticsScreen })),
);

function SeriesRoute() {
  const { activeWorkspaceId, isAdmin } = useHttpWorkspace();
  return (
    <HttpSeriesScreen
      key={activeWorkspaceId ?? 'no-workspace'}
      workspaceId={activeWorkspaceId}
      isAdmin={isAdmin}
    />
  );
}

function ScriptsRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return (
    <HttpScriptsScreen
      key={activeWorkspaceId ?? 'no-workspace'}
      workspaceId={activeWorkspaceId}
    />
  );
}

function ProvidersRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return (
    <HttpProvidersScreen
      key={activeWorkspaceId ?? 'no-workspace'}
      workspaceId={activeWorkspaceId}
    />
  );
}

function MediaRoute() {
  const { activeWorkspaceId, isAdmin } = useHttpWorkspace();
  return (
    <HttpMediaScreen
      key={activeWorkspaceId ?? 'no-workspace'}
      workspaceId={activeWorkspaceId}
      isAdmin={isAdmin}
    />
  );
}

function VideosRoute() {
  const { activeWorkspaceId, isAdmin } = useHttpWorkspace();
  return (
    <HttpVideosScreen
      key={activeWorkspaceId ?? 'no-workspace'}
      workspaceId={activeWorkspaceId}
      isAdmin={isAdmin}
    />
  );
}

function JourneyRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return <VideoJourney key={activeWorkspaceId ?? 'no-workspace'} workspaceId={activeWorkspaceId} />;
}

function EditorRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return <HttpEditorScreen key={activeWorkspaceId ?? 'no-workspace'} />;
}

function PlatformsRoute() {
  const { activeWorkspaceId, isAdmin } = useHttpWorkspace();
  return (
    <HttpPlatformsScreen
      key={activeWorkspaceId ?? 'no-workspace'}
      workspaceId={activeWorkspaceId}
      isAdmin={isAdmin}
    />
  );
}

function PublishingRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return (
    <HttpPublishingScreen key={activeWorkspaceId ?? 'no-workspace'} workspaceId={activeWorkspaceId} />
  );
}

function AutomationRoute() {
  const { activeWorkspaceId, isAdmin } = useHttpWorkspace();
  return (
    <HttpAutomationScreen
      key={activeWorkspaceId ?? 'no-workspace'}
      workspaceId={activeWorkspaceId}
      isAdmin={isAdmin}
    />
  );
}

function DashboardRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return <HttpDashboardScreen key={activeWorkspaceId ?? 'no-workspace'} workspaceId={activeWorkspaceId} />;
}

function BillingRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return <HttpBillingScreen key={activeWorkspaceId ?? 'no-workspace'} workspaceId={activeWorkspaceId} />;
}

function AnalyticsRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return <HttpAnalyticsScreen key={activeWorkspaceId ?? 'no-workspace'} workspaceId={activeWorkspaceId} />;
}

/**
 * HTTP-mode route table. It mirrors the prototype navigation and renders inside the same AppShell
 * (sidebar, topbar, command palette) so both transports share one layout. Migrated screens are
 * backed by `/api/v1`; unmigrated routes render an explicit placeholder and never mock data.
 */
export function HttpRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardRoute />} />
        <Route path="/series" element={<SeriesRoute />} />
        <Route path="/scripts" element={<ScriptsRoute />} />
        <Route path="/media" element={<MediaRoute />} />
        <Route path="/videos" element={<VideosRoute />} />
        <Route path="/journey" element={<JourneyRoute />} />
        <Route path="/editor" element={<EditorRoute />} />
        <Route path="/platforms" element={<PlatformsRoute />} />
        <Route path="/calendar" element={<PublishingRoute />} />
        <Route path="/automation" element={<AutomationRoute />} />
        <Route path="/providers" element={<ProvidersRoute />} />
        <Route path="/billing" element={<BillingRoute />} />
        <Route path="/analytics" element={<AnalyticsRoute />} />
        <Route path="/settings" element={<HttpSettingsScreen />} />
        <Route path="*" element={<NotFoundScreen />} />
      </Route>
    </Routes>
  );
}
