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

/* ------------------------------------------------------------------ */
/* Phase 3 — AI provider hub (SRS §7.2, OpenAPI Provider/Credential)   */
/* ------------------------------------------------------------------ */

export type CapabilityDto = 'TEXT' | 'IMAGE' | 'VIDEO' | 'SPEECH' | 'TRANSCRIBE' | 'MUSIC';

export interface ProviderDto {
  id: string;
  providerCode: string;
  providerName: string;
  vendor: string;
  baseUrl: string;
  authType: 'API_KEY' | 'OAUTH';
  enabled: boolean;
  customEndpoint: boolean;
  supportedCapabilities: CapabilityDto[];
  health: 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  healthLatencyMs?: number | null;
  healthCheckedAt?: string | null;
  healthDetail?: string | null;
  createdAt: string;
}

export interface RegisterProviderRequest {
  providerCode: string;
  providerName: string;
  vendor?: string;
  baseUrl: string;
  authType?: 'API_KEY' | 'OAUTH';
  capabilities?: CapabilityDto[];
}

export interface UpdateProviderRequest {
  baseUrl?: string;
  enabled?: boolean;
}

export interface ProviderHealthDto {
  providerId: string;
  health: 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';
  latencyMs?: number | null;
  checkedAt: string;
  detail?: string | null;
}

export interface ProviderModelDto {
  id: string;
  providerId: string;
  externalModelId: string;
  displayName: string;
  modelType: CapabilityDto;
  capabilities: CapabilityDto[];
  capabilitiesSource: 'CONFIGURED' | 'STATIC_CATALOG' | 'DISCOVERED';
  pricing: Record<string, unknown>;
  enabled: boolean;
  latencyMs?: number | null;
}

export interface ModelDiscoveryDto {
  providerId: string;
  source: 'REMOTE_API' | 'STATIC_CATALOG';
  discovered: number;
  models: ProviderModelDto[];
}

export interface CredentialDto {
  id: string;
  workspaceId: string;
  providerId: string;
  credentialName: string;
  billingMode: 'BYOK' | 'MANAGED';
  maskedSecret: string;
  encryptionKeyVersion: string;
  validationStatus: 'VALID' | 'INVALID' | 'UNVALIDATED';
  lastValidatedAt?: string | null;
  enabled: boolean;
  monthlyBudgetUsd: number;
  spentUsd: number;
}

export interface AddCredentialRequest {
  providerId: string;
  credentialName: string;
  billingMode: 'BYOK' | 'MANAGED';
  apiKey: string;
  monthlyBudgetUsd?: number;
}

export interface BudgetRequest {
  scope: 'WORKSPACE' | 'CREDENTIAL' | 'SERIES';
  targetId?: string | null;
  period?: 'DAILY' | 'MONTHLY';
  amount: number;
  currency: string;
}

export interface BudgetDto {
  id: string;
  scope: 'WORKSPACE' | 'CREDENTIAL' | 'SERIES';
  targetId?: string | null;
  period: 'DAILY' | 'MONTHLY';
  amount: number;
  currency: string;
  spent: number;
}

export type TaskTypeDto =
  | 'TOPIC_IDEATION'
  | 'SCRIPT_GENERATION'
  | 'IMAGE_GENERATION'
  | 'VIDEO_GENERATION'
  | 'VOICE_GENERATION'
  | 'SPEECH_TO_TEXT'
  | 'MUSIC_GENERATION';

export interface TaskMappingDto {
  task: TaskTypeDto;
  providerId?: string | null;
  modelId?: string | null;
  fallbackModelId?: string | null;
  timeoutSeconds: number;
  maxRetries: number;
}

export interface TaskMappingRequest {
  task: TaskTypeDto;
  modelId?: string | null;
  fallbackModelId?: string | null;
  timeoutSeconds?: number;
  maxRetries?: number;
}

export interface UsageSummaryDto {
  from: string;
  to: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  actualCostUsd?: number | null;
  byProvider: Array<Record<string, unknown>>;
}
