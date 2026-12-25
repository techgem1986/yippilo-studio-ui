/**
 * Transport DTOs matching yippilo-studio-service/yippilo-studio-api/src/main/resources/openapi/
 * yippilo-studio-api.yaml. These types describe the reviewed /api/v1 contract for the HTTP
 * transport; the prototype mock client continues to use the richer UI `Database` model.
 */

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  code: string;
  requestId?: string;
  errors?: string[];
}

export interface SystemInfo {
  service: string;
  version: string;
  apiVersion: string;
  runtimeRole: 'local' | 'api' | 'worker' | 'test' | string;
  activeProfiles: string[];
  authenticated: boolean;
  serverTime: string;
}

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'MEMBER';
  status: 'ACTIVE' | 'DISABLED' | 'PENDING';
  emailVerified: boolean;
  preferences?: Record<string, unknown>;
  createdAt: string;
}

export interface SessionResponse {
  authenticated: boolean;
  user?: UserDto | null;
  activeWorkspaceId?: string | null;
  csrfToken?: string | null;
  sessionExpiresAt?: string | null;
}

export interface WorkspaceDto {
  id: string;
  name: string;
  workspaceType: 'LOCAL' | 'TEAM';
  ownerId: string;
  timezone: string;
  currency: string;
  role?: 'ADMIN' | 'MEMBER';
  createdAt: string;
}

export interface CreateWorkspaceRequest {
  name: string;
  workspaceType?: 'LOCAL' | 'TEAM';
  timezone?: string;
  currency?: string;
}

export interface UpdateWorkspaceRequest {
  name?: string;
  timezone?: string;
  currency?: string;
}

export interface UpdateProfileRequest {
  displayName?: string;
  email?: string;
  preferences?: Record<string, unknown>;
}

export interface WorkspaceMemberDto {
  userId: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'MEMBER';
  status: string;
}

export interface ProjectDto {
  id: string;
  workspaceId: string;
  name: string;
  createdAt: string;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}
