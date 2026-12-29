import { readStoredWorkspaceId } from '@/lib/workspace-selection';
import type {
  AddCredentialRequest,
  BudgetDto,
  BudgetRequest,
  CreateSeriesRequest,
  CreateWorkspaceRequest,
  CredentialDto,
  GenerateAudioRequest,
  GenerateImageRequest,
  GenerateScriptRequest,
  GenerateTopicsRequest,
  GenerateVideoClipRequest,
  HookResponse,
  JobDto,
  JobPageDto,
  LoginRequest,
  MediaAssetDto,
  MediaAssetPageDto,
  MediaVersionDto,
  ModelDiscoveryDto,
  NicheDto,
  NicheRequest,
  PageResponse,
  PlatformMetadataDto,
  ProblemDetails,
  ProjectDto,
  PromptTemplateDto,
  PromptTemplateRequest,
  ProviderDto,
  ProviderHealthDto,
  ProviderModelDto,
  RegenerateMediaRequest,
  RegisterProviderRequest,
  RegisterRequest,
  RenderVideoRequest,
  ReorderScenesRequest,
  SaveVersionRequest,
  SceneManifestRequest,
  ScriptDto,
  ScriptVersionDto,
  SeriesDto,
  SessionResponse,
  SystemInfo,
  TaskMappingDto,
  TaskMappingRequest,
  TopicDto,
  UpdateProfileRequest,
  UpdateProviderRequest,
  UpdateSceneRequest,
  UpdateScriptRequest,
  UpdateSeriesRequest,
  UpdateVideoRequest,
  UpdateWorkspaceRequest,
  UploadMediaInput,
  UsageSummaryDto,
  UserDto,
  VideoProjectDto,
  WorkspaceDto,
  WorkspaceMemberDto,
  AddSceneRequest,
  ActivityEventDto,
  AnalyticsOverviewDto,
  AutomationConfigDto,
  AutomationConfigRequest,
  AutomationRunDto,
  BillingAccountDto,
  ConnectAccountRequest,
  CreatePublishingJobRequest,
  CreateVideoRequest,
  CreditBalanceDto,
  CreditTransactionPageDto,
  DashboardSummaryDto,
  MediaDeliveryConfigDto,
  NotificationDto,
  OAuthStartDto,
  PublishingJobDetailDto,
  PublishingJobDto,
  PublishingJobPageDto,
  ReconciliationEntryDto,
  ReschedulePublishingRequest,
  SocialAccountDto,
  SocialOAuthAppDto,
  SaveSocialOAuthAppRequest,
  SocialPlatformDto,
  SocialPlatformReadinessDto,
  SystemSettingsDto,
  UpdateMediaDeliveryRequest,
  UsageRecordPageDto,
} from './contracts';

/** Error surfaced when an HTTP-mode caller invokes an operation that is not migrated yet. */
export class HttpTransportError extends Error {
  readonly code = 'NOT_MIGRATED';

  constructor(operation: string) {
    super(`HTTP transport: "${operation}" is not implemented yet. Switch VITE_API_MODE=mock to use the prototype mock.`);
    this.name = 'HttpTransportError';
  }
}

/** Error parsed from an RFC 9457 problem+json response. Backend errors are never hidden. */
export class HttpApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly errors: string[];

  constructor(problem: Partial<ProblemDetails> & { status: number; message: string }) {
    super(problem.message);
    this.name = 'HttpApiError';
    this.status = problem.status;
    this.code = problem.code ?? 'HTTP_ERROR';
    this.requestId = problem.requestId ?? null;
    this.errors = problem.errors ?? [];
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Multipart form data; sent as-is so the browser sets the boundary content type. */
  formData?: FormData;
};

const CSRF_COOKIE = 'XSRF-TOKEN';
const CSRF_HEADER = 'X-XSRF-TOKEN';

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

/**
 * Subscribe to "session is no longer valid" signals (a 401 from any authenticated call). The
 * store uses this to drop back to the login screen with an explicit session-expired notice.
 * Returns an unsubscribe function.
 */
export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  for (const listener of [...unauthorizedListeners]) {
    listener();
  }
}

/** Human-readable error summary including the backend problem code and request id. */
export function describeHttpError(error: unknown): string {
  if (error instanceof HttpApiError) {
    const details = [error.code, error.requestId ? `request ${error.requestId}` : null]
      .filter(Boolean)
      .join(' · ');
    return details ? `${error.message} (${details})` : error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unexpected error';
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const found = document.cookie.split('; ').find((part) => part.startsWith(prefix));
  return found ? decodeURIComponent(found.slice(prefix.length)) : null;
}

/**
 * Minimal typed client for the reviewed /api/v1 contract. It relies on the HttpOnly session
 * cookie (`credentials: 'include'`) and echoes the readable XSRF-TOKEN cookie as X-XSRF-TOKEN on
 * unsafe methods. Errors are decoded from application/problem+json so callers can surface the
 * backend code and request id.
 */
export class YippiloHttpClient {
  constructor(private readonly baseUrl: string = '') {}

  systemInfo(): Promise<SystemInfo> {
    return this.request<SystemInfo>('/api/v1/system/info');
  }

  session(): Promise<SessionResponse> {
    return this.request<SessionResponse>('/api/v1/auth/session');
  }

  login(email: string, password: string): Promise<SessionResponse> {
    const body: LoginRequest = { email, password };
    return this.request<SessionResponse>('/api/v1/auth/login', { method: 'POST', body });
  }

  logout(): Promise<void> {
    return this.request<void>('/api/v1/auth/logout', { method: 'POST' });
  }

  /**
   * Controlled registration (FR-AUTH-001). The backend answers 201 with the created user and no
   * session, 403 `REGISTRATION_DISABLED` unless registration is enabled, and 409
   * `EMAIL_ALREADY_EXISTS` for a duplicate address — callers sign in afterwards via `login`.
   */
  register(body: RegisterRequest): Promise<UserDto> {
    return this.request<UserDto>('/api/v1/auth/register', { method: 'POST', body });
  }

  me(): Promise<UserDto> {
    return this.request<UserDto>('/api/v1/users/me');
  }

  updateProfile(patch: UpdateProfileRequest): Promise<UserDto> {
    return this.request<UserDto>('/api/v1/users/me', { method: 'PUT', body: patch });
  }

  listWorkspaces(page = 0, size = 50): Promise<PageResponse<WorkspaceDto>> {
    return this.request<PageResponse<WorkspaceDto>>(`/api/v1/workspaces?page=${page}&size=${size}`);
  }

  getWorkspace(id: string): Promise<WorkspaceDto> {
    return this.request<WorkspaceDto>(`/api/v1/workspaces/${id}`);
  }

  createWorkspace(body: CreateWorkspaceRequest): Promise<WorkspaceDto> {
    return this.request<WorkspaceDto>('/api/v1/workspaces', { method: 'POST', body });
  }

  updateWorkspace(id: string, patch: UpdateWorkspaceRequest): Promise<WorkspaceDto> {
    return this.request<WorkspaceDto>(`/api/v1/workspaces/${id}`, { method: 'PUT', body: patch });
  }

  listMembers(workspaceId: string): Promise<WorkspaceMemberDto[]> {
    return this.request<WorkspaceMemberDto[]>(`/api/v1/workspaces/${workspaceId}/members`);
  }

  listProjects(workspaceId: string): Promise<ProjectDto[]> {
    return this.request<ProjectDto[]>(`/api/v1/workspaces/${workspaceId}/projects`);
  }

  /* ---------------- Phase 3: AI provider hub ---------------- */

  listProviders(): Promise<ProviderDto[]> {
    return this.request<ProviderDto[]>('/api/v1/providers');
  }

  registerProvider(body: RegisterProviderRequest): Promise<ProviderDto> {
    return this.request<ProviderDto>('/api/v1/providers', { method: 'POST', body });
  }

  updateProvider(id: string, patch: UpdateProviderRequest): Promise<ProviderDto> {
    return this.request<ProviderDto>(`/api/v1/providers/${id}`, { method: 'PATCH', body: patch });
  }

  deleteProvider(id: string): Promise<void> {
    return this.request<void>(`/api/v1/providers/${id}`, { method: 'DELETE' });
  }

  discoverModels(providerId: string): Promise<ModelDiscoveryDto> {
    return this.request<ModelDiscoveryDto>(`/api/v1/providers/${providerId}/models/discover`, {
      method: 'POST',
    });
  }

  probeProviderHealth(providerId: string): Promise<ProviderHealthDto> {
    return this.request<ProviderHealthDto>(`/api/v1/providers/${providerId}/health`, {
      method: 'POST',
    });
  }

  listCredentials(): Promise<CredentialDto[]> {
    return this.request<CredentialDto[]>('/api/v1/providers/credentials');
  }

  addCredential(body: AddCredentialRequest): Promise<CredentialDto> {
    return this.request<CredentialDto>('/api/v1/providers/credentials', { method: 'POST', body });
  }

  deleteCredential(id: string): Promise<void> {
    return this.request<void>(`/api/v1/providers/credentials/${id}`, { method: 'DELETE' });
  }

  validateCredential(id: string): Promise<CredentialDto> {
    return this.request<CredentialDto>(`/api/v1/providers/credentials/${id}/validate`, {
      method: 'POST',
    });
  }

  setCredentialBudget(id: string, body: BudgetRequest): Promise<CredentialDto> {
    return this.request<CredentialDto>(`/api/v1/providers/credentials/${id}/budget`, {
      method: 'PUT',
      body,
    });
  }

  listModels(): Promise<ProviderModelDto[]> {
    return this.request<ProviderModelDto[]>('/api/v1/models');
  }

  toggleModel(id: string, enabled: boolean): Promise<ProviderModelDto> {
    return this.request<ProviderModelDto>(`/api/v1/models/${id}`, {
      method: 'PATCH',
      body: { enabled },
    });
  }

  setModelCapabilities(id: string, capabilities: string[]): Promise<ProviderModelDto> {
    return this.request<ProviderModelDto>(`/api/v1/models/${id}/capabilities`, {
      method: 'PUT',
      body: { capabilities },
    });
  }

  listTaskMappings(): Promise<TaskMappingDto[]> {
    return this.request<TaskMappingDto[]>('/api/v1/models/task-mapping');
  }

  setTaskMapping(body: TaskMappingRequest): Promise<TaskMappingDto> {
    return this.request<TaskMappingDto>('/api/v1/models/task-mapping', { method: 'PUT', body });
  }

  usageSummary(): Promise<UsageSummaryDto> {
    return this.request<UsageSummaryDto>('/api/v1/usage/summary');
  }

  listBudgets(): Promise<BudgetDto[]> {
    return this.request<BudgetDto[]>('/api/v1/billing/budgets');
  }

  /* ---------------- Phase 4: content studio ---------------- */

  listNiches(): Promise<NicheDto[]> {
    return this.request<NicheDto[]>('/api/v1/niches');
  }

  createNiche(body: NicheRequest): Promise<NicheDto> {
    return this.request<NicheDto>('/api/v1/niches', { method: 'POST', body });
  }

  listSeries(): Promise<SeriesDto[]> {
    return this.request<SeriesDto[]>('/api/v1/series');
  }

  createSeries(body: CreateSeriesRequest): Promise<SeriesDto> {
    return this.request<SeriesDto>('/api/v1/series', { method: 'POST', body });
  }

  updateSeries(id: string, patch: UpdateSeriesRequest): Promise<SeriesDto> {
    return this.request<SeriesDto>(`/api/v1/series/${id}`, { method: 'PUT', body: patch });
  }

  deleteSeries(id: string): Promise<void> {
    return this.request<void>(`/api/v1/series/${id}`, { method: 'DELETE' });
  }

  listTopics(seriesId: string): Promise<TopicDto[]> {
    return this.request<TopicDto[]>(`/api/v1/topics?seriesId=${encodeURIComponent(seriesId)}`);
  }

  generateTopics(body: GenerateTopicsRequest): Promise<JobDto> {
    return this.request<JobDto>('/api/v1/topics/generate', { method: 'POST', body });
  }

  selectTopic(id: string): Promise<TopicDto> {
    return this.request<TopicDto>(`/api/v1/topics/${id}/select`, { method: 'POST' });
  }

  listScripts(seriesId?: string): Promise<ScriptDto[]> {
    const query = seriesId ? `?seriesId=${encodeURIComponent(seriesId)}` : '';
    return this.request<ScriptDto[]>(`/api/v1/scripts${query}`);
  }

  generateScript(body: GenerateScriptRequest): Promise<JobDto> {
    return this.request<JobDto>('/api/v1/scripts/generate', { method: 'POST', body });
  }

  getScript(id: string): Promise<ScriptDto> {
    return this.request<ScriptDto>(`/api/v1/scripts/${id}`);
  }

  updateScript(id: string, body: UpdateScriptRequest): Promise<ScriptDto> {
    return this.request<ScriptDto>(`/api/v1/scripts/${id}`, { method: 'PUT', body });
  }

  listScriptVersions(id: string): Promise<ScriptVersionDto[]> {
    return this.request<ScriptVersionDto[]>(`/api/v1/scripts/${id}/versions`);
  }

  saveScriptVersion(id: string, body: SaveVersionRequest): Promise<ScriptVersionDto> {
    return this.request<ScriptVersionDto>(`/api/v1/scripts/${id}/versions`, {
      method: 'POST',
      body,
    });
  }

  rewriteScript(id: string): Promise<ScriptDto> {
    return this.request<ScriptDto>(`/api/v1/scripts/${id}/rewrite`, { method: 'POST' });
  }

  generateScriptHook(id: string): Promise<HookResponse> {
    return this.request<HookResponse>(`/api/v1/scripts/${id}/hook`, { method: 'POST' });
  }

  approveScript(id: string): Promise<ScriptDto> {
    return this.request<ScriptDto>(`/api/v1/scripts/${id}/approve`, { method: 'POST' });
  }

  rejectScript(id: string): Promise<ScriptDto> {
    return this.request<ScriptDto>(`/api/v1/scripts/${id}/reject`, { method: 'POST' });
  }

  generateScriptMetadata(id: string): Promise<PlatformMetadataDto> {
    return this.request<PlatformMetadataDto>(`/api/v1/scripts/${id}/metadata`, {
      method: 'POST',
    });
  }

  listPromptTemplates(): Promise<PromptTemplateDto[]> {
    return this.request<PromptTemplateDto[]>('/api/v1/prompt-templates');
  }

  createPromptTemplate(body: PromptTemplateRequest): Promise<PromptTemplateDto> {
    return this.request<PromptTemplateDto>('/api/v1/prompt-templates', { method: 'POST', body });
  }

  getJob(id: string): Promise<JobDto> {
    return this.request<JobDto>(`/api/v1/jobs/${id}`);
  }

  listJobs(params: { status?: string; type?: string; page?: number; size?: number } = {}): Promise<JobPageDto> {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.type) query.set('type', params.type);
    if (params.page !== undefined) query.set('page', String(params.page));
    if (params.size !== undefined) query.set('size', String(params.size));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<JobPageDto>(`/api/v1/jobs${suffix}`);
  }

  /* ---------------- Phase 5: media library ---------------- */

  listMedia(
    params: {
      kind?: string;
      seriesId?: string;
      scriptId?: string;
      q?: string;
      page?: number;
      size?: number;
    } = {},
  ): Promise<MediaAssetPageDto> {
    const query = new URLSearchParams();
    if (params.kind) query.set('kind', params.kind);
    if (params.seriesId) query.set('seriesId', params.seriesId);
    if (params.scriptId) query.set('scriptId', params.scriptId);
    if (params.q) query.set('q', params.q);
    if (params.page !== undefined) query.set('page', String(params.page));
    if (params.size !== undefined) query.set('size', String(params.size));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<MediaAssetPageDto>(`/api/v1/media${suffix}`);
  }

  getMedia(id: string): Promise<MediaAssetDto> {
    return this.request<MediaAssetDto>(`/api/v1/media/${id}`);
  }

  uploadMedia(input: UploadMediaInput): Promise<MediaAssetDto> {
    const form = new FormData();
    form.append('file', input.file, input.file.name);
    if (input.label) form.append('label', input.label);
    if (input.license) form.append('license', input.license);
    if (input.attribution) form.append('attribution', input.attribution);
    if (input.kind) form.append('kind', input.kind);
    return this.request<MediaAssetDto>('/api/v1/media/upload', { method: 'POST', formData: form });
  }

  deleteMedia(id: string): Promise<void> {
    return this.request<void>(`/api/v1/media/${id}`, { method: 'DELETE' });
  }

  listMediaVersions(id: string): Promise<MediaVersionDto[]> {
    return this.request<MediaVersionDto[]>(`/api/v1/media/${id}/versions`);
  }

  generateImage(body: GenerateImageRequest): Promise<JobDto> {
    return this.request<JobDto>('/api/v1/media/images/generate', { method: 'POST', body });
  }

  generateVideoClip(body: GenerateVideoClipRequest): Promise<JobDto> {
    return this.request<JobDto>('/api/v1/media/video-clips/generate', { method: 'POST', body });
  }

  generateAudio(body: GenerateAudioRequest): Promise<JobDto> {
    return this.request<JobDto>('/api/v1/media/audio/generate', { method: 'POST', body });
  }

  regenerateMedia(id: string, body: RegenerateMediaRequest = {}): Promise<JobDto> {
    return this.request<JobDto>(`/api/v1/media/${id}/regenerate`, { method: 'POST', body });
  }

  /** Same-origin URL that answers with a 302 to a short-lived signed object URL. */
  mediaDownloadUrl(id: string): string {
    return `${this.baseUrl}/api/v1/media/${id}/download`;
  }

  /* ---------------- Phase 6: video projects ---------------- */

  listVideos(): Promise<VideoProjectDto[]> {
    return this.request<VideoProjectDto[]>('/api/v1/videos');
  }

  getVideo(id: string): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}`);
  }

  createVideo(body: CreateVideoRequest): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>('/api/v1/videos', { method: 'POST', body });
  }

  updateVideo(id: string, patch: UpdateVideoRequest): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}`, { method: 'PUT', body: patch });
  }

  deleteVideo(id: string): Promise<void> {
    return this.request<void>(`/api/v1/videos/${id}`, { method: 'DELETE' });
  }

  updateVideoManifest(id: string, body: SceneManifestRequest): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}/manifest`, { method: 'PUT', body });
  }

  addVideoScene(id: string, body: AddSceneRequest): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}/scenes`, { method: 'POST', body });
  }

  reorderVideoScenes(id: string, body: ReorderScenesRequest): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}/scenes/reorder`, {
      method: 'POST',
      body,
    });
  }

  updateVideoScene(id: string, sceneId: string, patch: UpdateSceneRequest): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}/scenes/${sceneId}`, {
      method: 'PATCH',
      body: patch,
    });
  }

  deleteVideoScene(id: string, sceneId: string): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}/scenes/${sceneId}`, {
      method: 'DELETE',
    });
  }

  renderVideo(id: string, body: RenderVideoRequest = {}): Promise<JobDto> {
    return this.request<JobDto>(`/api/v1/videos/${id}/render`, { method: 'POST', body });
  }

  retryVideoRender(id: string, renderId: string): Promise<JobDto> {
    return this.request<JobDto>(`/api/v1/videos/${id}/renders/${renderId}/retry`, {
      method: 'POST',
    });
  }

  /** Same-origin stream URL for the latest successful render (cookie-authenticated). */
  videoPreviewUrl(id: string): string {
    return `${this.baseUrl}/api/v1/videos/${id}/preview`;
  }

  videoDownloadUrl(id: string): string {
    return `${this.baseUrl}/api/v1/videos/${id}/download`;
  }

  videoThumbnailUrl(id: string): string {
    return `${this.baseUrl}/api/v1/videos/${id}/thumbnail`;
  }

  /* ---------------- Phase 7: social accounts + publishing ---------------- */

  listSocialAccounts(): Promise<SocialAccountDto[]> {
    return this.request<SocialAccountDto[]>('/api/v1/social/accounts');
  }

  /** Per-platform OAuth readiness (developer app configured + scopes) for the connect onboarding. */
  listSocialPlatforms(): Promise<SocialPlatformReadinessDto[]> {
    return this.request<SocialPlatformReadinessDto[]>('/api/v1/social/platforms');
  }

  /** Platform OAuth app settings, masked (ADMIN). One Google/Meta app serves every workspace. */
  listSocialOAuthApps(): Promise<SocialOAuthAppDto[]> {
    return this.request<SocialOAuthAppDto[]>('/api/v1/social/oauth-apps');
  }

  /** Stores the platform-wide OAuth app credentials once; the secret is write-only (ADMIN). */
  saveSocialOAuthApp(
    provider: 'google' | 'meta',
    body: SaveSocialOAuthAppRequest,
  ): Promise<SocialOAuthAppDto> {
    return this.request<SocialOAuthAppDto>(`/api/v1/social/oauth-apps/${provider}`, {
      method: 'PUT',
      body,
    });
  }

  clearSocialOAuthApp(provider: 'google' | 'meta'): Promise<SocialOAuthAppDto[]> {
    return this.request<SocialOAuthAppDto[]>(`/api/v1/social/oauth-apps/${provider}`, {
      method: 'DELETE',
    });
  }

  /** Starts the OAuth redirect; the caller navigates to `authorizationUrl` (state/PKCE issued). */
  startSocialConnect(
    platform: SocialPlatformDto,
    body: ConnectAccountRequest = {},
  ): Promise<OAuthStartDto> {
    return this.request<OAuthStartDto>(`/api/v1/social/${platform.toLowerCase()}/connect`, {
      method: 'POST',
      body,
    });
  }

  reconnectSocialAccount(id: string): Promise<SocialAccountDto> {
    return this.request<SocialAccountDto>(`/api/v1/social/accounts/${id}/reconnect`, {
      method: 'POST',
    });
  }

  disconnectSocialAccount(id: string): Promise<void> {
    return this.request<void>(`/api/v1/social/accounts/${id}`, { method: 'DELETE' });
  }

  getMediaDelivery(): Promise<MediaDeliveryConfigDto> {
    return this.request<MediaDeliveryConfigDto>('/api/v1/social/media-delivery');
  }

  updateMediaDelivery(body: UpdateMediaDeliveryRequest): Promise<MediaDeliveryConfigDto> {
    return this.request<MediaDeliveryConfigDto>('/api/v1/social/media-delivery', {
      method: 'PUT',
      body,
    });
  }

  listPublishingJobs(params: { status?: string; page?: number; size?: number } = {}): Promise<PublishingJobPageDto> {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.page !== undefined) query.set('page', String(params.page));
    if (params.size !== undefined) query.set('size', String(params.size));
    const suffix = query.toString();
    return this.request<PublishingJobPageDto>(
      `/api/v1/publishing/jobs${suffix ? `?${suffix}` : ''}`,
    );
  }

  createPublishingJob(body: CreatePublishingJobRequest): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>('/api/v1/publishing/jobs', { method: 'POST', body });
  }

  getPublishingJob(id: string): Promise<PublishingJobDetailDto> {
    return this.request<PublishingJobDetailDto>(`/api/v1/publishing/jobs/${id}`);
  }

  approvePublishingJob(id: string): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/approve`, {
      method: 'POST',
    });
  }

  rejectPublishingJob(id: string): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/reject`, {
      method: 'POST',
    });
  }

  cancelPublishingJob(id: string): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/cancel`, {
      method: 'POST',
    });
  }

  retryPublishingJob(id: string): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/retry`, {
      method: 'POST',
    });
  }

  /** Runs a due scheduled job immediately (the scheduler entry point; used for operator actions). */
  runPublishingJob(id: string): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/run`, { method: 'POST' });
  }

  reschedulePublishingJob(
    id: string,
    body: ReschedulePublishingRequest,
  ): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/reschedule`, {
      method: 'POST',
      body,
    });
  }

  /* ---------------- Phase 8: automation, runs and notifications ---------------- */

  listAutomationConfigs(): Promise<AutomationConfigDto[]> {
    return this.request<AutomationConfigDto[]>('/api/v1/automation/configurations');
  }

  createAutomationConfig(body: AutomationConfigRequest): Promise<AutomationConfigDto> {
    return this.request<AutomationConfigDto>('/api/v1/automation/configurations', {
      method: 'POST',
      body,
    });
  }

  updateAutomationConfig(
    id: string,
    body: AutomationConfigRequest,
  ): Promise<AutomationConfigDto> {
    return this.request<AutomationConfigDto>(`/api/v1/automation/configurations/${id}`, {
      method: 'PUT',
      body,
    });
  }

  deleteAutomationConfig(id: string): Promise<void> {
    return this.request<void>(`/api/v1/automation/configurations/${id}`, { method: 'DELETE' });
  }

  pauseAutomation(id: string, reason?: string): Promise<AutomationConfigDto> {
    return this.request<AutomationConfigDto>(`/api/v1/automation/${id}/pause`, {
      method: 'POST',
      body: { reason },
    });
  }

  resumeAutomation(id: string): Promise<AutomationConfigDto> {
    return this.request<AutomationConfigDto>(`/api/v1/automation/${id}/resume`, {
      method: 'POST',
    });
  }

  runAutomationNow(id: string): Promise<AutomationRunDto> {
    return this.request<AutomationRunDto>(`/api/v1/automation/${id}/run`, { method: 'POST' });
  }

  listAutomationRuns(seriesId?: string): Promise<AutomationRunDto[]> {
    const suffix = seriesId ? `?seriesId=${encodeURIComponent(seriesId)}` : '';
    return this.request<AutomationRunDto[]>(`/api/v1/automation/runs${suffix}`);
  }

  listNotifications(unreadOnly = false): Promise<NotificationDto[]> {
    const suffix = unreadOnly ? '?unreadOnly=true' : '';
    return this.request<NotificationDto[]>(`/api/v1/notifications${suffix}`);
  }

  markAllNotificationsRead(): Promise<void> {
    return this.request<void>('/api/v1/notifications/read-all', { method: 'POST' });
  }

  /* ---------------- Phase 9: billing, usage, dashboard, analytics, settings ---------------- */

  usageRecords(page = 0, size = 50): Promise<UsageRecordPageDto> {
    return this.request<UsageRecordPageDto>(
      `/api/v1/usage/transactions?page=${page}&size=${size}`,
    );
  }

  /** Same-origin download URL for the usage export (CSV or JSON). */
  usageExportUrl(format: 'csv' | 'json' = 'csv'): string {
    return `${this.baseUrl}/api/v1/usage/export?format=${format}`;
  }

  billingAccounts(): Promise<BillingAccountDto[]> {
    return this.request<BillingAccountDto[]>('/api/v1/billing/accounts');
  }

  billingCredits(): Promise<CreditBalanceDto> {
    return this.request<CreditBalanceDto>('/api/v1/billing/credits');
  }

  billingTransactions(
    params: { ledger?: string; page?: number; size?: number } = {},
  ): Promise<CreditTransactionPageDto> {
    const query = new URLSearchParams();
    if (params.ledger) query.set('ledger', params.ledger);
    if (params.page !== undefined) query.set('page', String(params.page));
    if (params.size !== undefined) query.set('size', String(params.size));
    const suffix = query.toString();
    return this.request<CreditTransactionPageDto>(
      `/api/v1/billing/transactions${suffix ? `?${suffix}` : ''}`,
    );
  }

  billingReconciliation(): Promise<ReconciliationEntryDto[]> {
    return this.request<ReconciliationEntryDto[]>('/api/v1/billing/reconciliation');
  }

  dashboardSummary(): Promise<DashboardSummaryDto> {
    return this.request<DashboardSummaryDto>('/api/v1/dashboard/summary');
  }

  activityFeed(): Promise<ActivityEventDto[]> {
    return this.request<ActivityEventDto[]>('/api/v1/activity');
  }

  analyticsOverview(): Promise<AnalyticsOverviewDto> {
    return this.request<AnalyticsOverviewDto>('/api/v1/analytics/overview');
  }

  syncAnalytics(): Promise<AnalyticsOverviewDto> {
    return this.request<AnalyticsOverviewDto>('/api/v1/analytics/engagement/sync', {
      method: 'POST',
    });
  }

  systemSettings(): Promise<SystemSettingsDto> {
    return this.request<SystemSettingsDto>('/api/v1/settings');
  }

  updateAiBillingMode(aiBillingMode: string): Promise<SystemSettingsDto> {
    return this.request<SystemSettingsDto>('/api/v1/settings', {
      method: 'PUT',
      body: { aiBillingMode },
    });
  }

  /** Development/test profiles only; answers 404 in production-like profiles. */
  resetWorkspaceData(): Promise<void> {
    return this.request<void>('/api/v1/settings/reset', { method: 'POST' });
  }

  exportWorkspace(id: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(`/api/v1/workspaces/${id}/export`, {
      method: 'POST',
    });
  }

  deleteWorkspace(id: string, confirmName: string): Promise<void> {
    return this.request<void>(
      `/api/v1/workspaces/${id}?confirmName=${encodeURIComponent(confirmName)}`,
      { method: 'DELETE' },
    );
  }

  /** Explicit failure for operations that have not been migrated to the HTTP transport yet. */
  notMigrated(operation: string): never {
    throw new HttpTransportError(operation);
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = { Accept: 'application/json' };
    const workspaceId = readStoredWorkspaceId();
    if (workspaceId) {
      // The backend verifies membership for this workspace; it never trusts a client field alone.
      headers['X-Workspace-Id'] = workspaceId;
    }
    let body: BodyInit | undefined;
    if (options.formData !== undefined) {
      // Multipart upload: never set Content-Type so the browser adds the boundary.
      body = options.formData;
    } else if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }

    if (method !== 'GET') {
      let token = readCookie(CSRF_COOKIE);
      if (!token) {
        await this.fetchCsrfToken();
        token = readCookie(CSRF_COOKIE);
      }
      if (token) headers[CSRF_HEADER] = token;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body,
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await toApiError(response);
      // A 401 on an authenticated operation means the session is gone or expired. A 401 from a
      // public auth endpoint (login, register, …) is an endpoint answer and must stay on the form.
      if (error.status === 401 && !path.startsWith('/api/v1/auth/')) {
        notifyUnauthorized();
      }
      throw error;
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  /** Forces CSRF cookie issuance through the public session endpoint. */
  private async fetchCsrfToken(): Promise<void> {
    await fetch(`${this.baseUrl}/api/v1/auth/session`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'include',
    });
  }
}

async function toApiError(response: Response): Promise<HttpApiError> {
  let problem: Partial<ProblemDetails> | null = null;
  try {
    if ((response.headers.get('content-type') ?? '').includes('json')) {
      problem = (await response.json()) as Partial<ProblemDetails>;
    }
  } catch {
    problem = null;
  }
  return new HttpApiError({
    status: response.status,
    code: problem?.code,
    requestId: problem?.requestId,
    errors: problem?.errors,
    message:
      problem?.detail ??
      problem?.title ??
      `Backend request failed with HTTP ${response.status}`,
  });
}
