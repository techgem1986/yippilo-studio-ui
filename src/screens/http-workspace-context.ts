import { createContext, useContext } from 'react';
import type {
  ProjectDto,
  SystemInfo,
  UserDto,
  WorkspaceDto,
  WorkspaceMemberDto,
} from '@/api/contracts';

export interface HttpWorkspaceContextValue {
  user: UserDto | null;
  systemInfo: SystemInfo | null;
  workspaces: WorkspaceDto[];
  activeWorkspaceId: string | null;
  workspace: WorkspaceDto | null;
  members: WorkspaceMemberDto[];
  projects: ProjectDto[];
  loading: boolean;
  error: string | null;
  /** True only while the verified active membership role is ADMIN (mirrors the backend ADMIN gate). */
  isAdmin: boolean;
  selectWorkspace: (id: string | null) => void;
  reload: () => void;
  reloadWorkspace: () => void;
  applyWorkspace: (updated: WorkspaceDto) => void;
  applyUser: (updated: UserDto) => void;
  addWorkspace: (created: WorkspaceDto) => void;
}

/** Provided only in HTTP mode so the shared app shell can show backend session/workspace state. */
export const HttpWorkspaceContext = createContext<HttpWorkspaceContextValue | null>(null);

export function useHttpWorkspace(): HttpWorkspaceContextValue {
  const ctx = useContext(HttpWorkspaceContext);
  if (!ctx) throw new Error('useHttpWorkspace must be used inside <HttpWorkspaceProvider>');
  return ctx;
}

/** Returns the HTTP workspace context in HTTP mode, or null in prototype/mock mode. */
export function useOptionalHttpWorkspace(): HttpWorkspaceContextValue | null {
  return useContext(HttpWorkspaceContext);
}
