import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  ProjectDto,
  SystemInfo,
  UserDto,
  WorkspaceDto,
  WorkspaceMemberDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import {
  pickActiveWorkspace,
  readStoredWorkspaceId,
  storeWorkspaceId,
} from '@/lib/workspace-selection';
import { HttpWorkspaceContext } from './http-workspace-context';
import type { HttpWorkspaceContextValue } from './http-workspace-context';

/**
 * Loads the authenticated backend session, workspace memberships and the selected workspace's
 * members/projects. Wrapping the HTTP-mode routes with this provider lets the shared AppShell
 * (sidebar workspace selector, topbar, migrated screens) render real backend data only.
 */
export function HttpWorkspaceProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceDto | null>(null);
  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadToken, setLoadToken] = useState(0);
  const [workspaceToken, setWorkspaceToken] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([httpClient.session(), httpClient.systemInfo(), httpClient.listWorkspaces(0, 50)])
      .then(([sessionResponse, info, page]) => {
        if (!active) return;
        setSystemInfo(info);
        setUser(sessionResponse.user ?? null);
        const list = page.items ?? [];
        setWorkspaces(list);
        const chosen = pickActiveWorkspace(list, [
          readStoredWorkspaceId(),
          sessionResponse.activeWorkspaceId,
        ]);
        setActiveWorkspaceId(chosen ? chosen.id : null);
        if (chosen) storeWorkspaceId(chosen.id);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadToken]);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    let active = true;
    Promise.all([
      httpClient.getWorkspace(activeWorkspaceId),
      httpClient.listMembers(activeWorkspaceId),
      httpClient.listProjects(activeWorkspaceId),
    ])
      .then(([workspaceResponse, memberList, projectList]) => {
        if (!active) return;
        setWorkspace(workspaceResponse);
        setMembers(memberList);
        setProjects(projectList);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      });
    return () => {
      active = false;
    };
  }, [activeWorkspaceId, workspaceToken]);

  const selectWorkspace = useCallback((id: string | null) => {
    setActiveWorkspaceId(id);
    storeWorkspaceId(id);
    setWorkspace(null);
    setMembers([]);
    setProjects([]);
    setError(null);
  }, []);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setLoadToken((token) => token + 1);
    setWorkspaceToken((token) => token + 1);
  }, []);

  const reloadWorkspace = useCallback(() => {
    setWorkspaceToken((token) => token + 1);
  }, []);

  const applyWorkspace = useCallback((updated: WorkspaceDto) => {
    setWorkspace(updated);
    setWorkspaces((list) => list.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
  }, []);

  const applyUser = useCallback((updated: UserDto) => {
    setUser(updated);
  }, []);

  const addWorkspace = useCallback((created: WorkspaceDto) => {
    setWorkspaces((list) => [...list, created]);
    setActiveWorkspaceId(created.id);
    storeWorkspaceId(created.id);
    setWorkspace(created);
    setMembers([]);
    setProjects([]);
  }, []);

  const role =
    workspace?.role ?? workspaces.find((item) => item.id === activeWorkspaceId)?.role ?? null;
  const isAdmin = role === 'ADMIN';

  const value = useMemo<HttpWorkspaceContextValue>(
    () => ({
      user,
      systemInfo,
      workspaces,
      activeWorkspaceId,
      workspace,
      members,
      projects,
      loading,
      error,
      isAdmin,
      selectWorkspace,
      reload,
      reloadWorkspace,
      applyWorkspace,
      applyUser,
      addWorkspace,
    }),
    [
      user,
      systemInfo,
      workspaces,
      activeWorkspaceId,
      workspace,
      members,
      projects,
      loading,
      error,
      isAdmin,
      selectWorkspace,
      reload,
      reloadWorkspace,
      applyWorkspace,
      applyUser,
      addWorkspace,
    ],
  );

  return <HttpWorkspaceContext.Provider value={value}>{children}</HttpWorkspaceContext.Provider>;
}
