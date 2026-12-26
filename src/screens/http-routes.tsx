import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { HttpPlaceholderScreen } from './http-placeholder';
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
const HttpEditorScreen = lazy(() =>
  import('./http-editor').then((module) => ({ default: module.HttpEditorScreen })),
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

function EditorRoute() {
  const { activeWorkspaceId } = useHttpWorkspace();
  return <HttpEditorScreen key={activeWorkspaceId ?? 'no-workspace'} />;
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
        <Route
          path="/"
          element={
            <HttpPlaceholderScreen
              title="Dashboard"
              phase="Phase 9"
              description="Dashboard summaries, queue/activity feeds and provider health are backed by Phase 9 APIs. Use the backend-backed pages below in the meantime."
            />
          }
        />
        <Route path="/series" element={<SeriesRoute />} />
        <Route path="/scripts" element={<ScriptsRoute />} />
        <Route path="/media" element={<MediaRoute />} />
        <Route path="/videos" element={<VideosRoute />} />
        <Route path="/editor" element={<EditorRoute />} />
        <Route
          path="/platforms"
          element={
            <HttpPlaceholderScreen
              title="Social accounts"
              phase="Phase 7"
              description="OAuth account connections for YouTube, Facebook Pages and Instagram arrive with the social publishing phase."
            />
          }
        />
        <Route
          path="/calendar"
          element={
            <HttpPlaceholderScreen
              title="Publishing Calendar"
              phase="Phase 8"
              description="Scheduling, approval queue and publishing history arrive with the automation phase."
            />
          }
        />
        <Route
          path="/automation"
          element={
            <HttpPlaceholderScreen
              title="Automation engine"
              phase="Phase 8"
              description="Automation configurations, runs and pause/resume controls arrive with the automation phase."
            />
          }
        />
        <Route path="/providers" element={<ProvidersRoute />} />
        <Route
          path="/billing"
          element={
            <HttpPlaceholderScreen
              title="Usage & billing"
              phase="Phase 9"
              description="Managed credits, ledgers, budgets and usage exports arrive with the billing phase."
            />
          }
        />
        <Route
          path="/analytics"
          element={
            <HttpPlaceholderScreen
              title="Analytics"
              phase="Phase 9"
              description="Cross-platform analytics snapshots arrive with the analytics phase."
            />
          }
        />
        <Route path="/settings" element={<HttpSettingsScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
