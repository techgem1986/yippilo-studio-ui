import type {
  AddCredentialRequest,
  AdminUsageOverviewDto,
  AutomationConfigDto,
  AutomationConfigRequest,
  AutomationRunDto,
  BudgetDto,
  BudgetRequest,
  ConnectAccountRequest,
  CreateSeriesRequest,
  CredentialDto,
  DeleteAccountRequest,
  JobDto,
  JourneyOptionsDto,
  LoginRequest,
  MediaAssetDto,
  ModelDiscoveryDto,
  OAuthStartDto,
  ProblemDetails,
  ProviderDto,
  ProviderHealthDto,
  ProviderModelDto,
  PublishNowRequest,
  PublishNowTargetDto,
  PublishingJobDto,
  RegisterProviderRequest,
  RegisterRequest,
  RenderVideoRequest,
  SaveSocialOAuthAppRequest,
  SeriesDto,
  SessionResponse,
  SocialAccountDto,
  ExchangeRateDto,
  ProviderBillingDto,
  FirebaseStorageDto,
  SaveFirebaseStorageRequest,
  GoogleCloudBillingDto,
  SaveGoogleCloudBillingRequest,
  SocialOAuthAppDto,
  SocialPlatformDto,
  SocialPlatformReadinessDto,
  SystemInfo,
  QualityGateSettingsDto,
  TaskMappingDto,
  TaskMappingRequest,
  UpdateProfileRequest,
  UpdateProviderRequest,
  UpdateSeriesRequest,
  UncertainReservationDto,
  UploadMediaInput,
  UsageSummaryDto,
  UserDto,
  VideoLibraryItemDto,
  VideoProjectDto,
} from './contracts';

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

/**
 * Human-readable error sentence for a creator (COPY-001, COPY-002). The backend problem code and
 * request id are deliberately left out — they live in `errorSupportDetails` behind a disclosure.
 */
export function describeHttpError(error: unknown): string {
  if (error instanceof HttpApiError) {
    return error.message;
  }
  if (error instanceof TypeError) {
    // fetch() rejects with a TypeError when the request never reached the studio (offline, 5xx proxy).
    return "We couldn't reach the studio. Check your connection and try again.";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

/** Backend code + request id for support follow-up; never rendered as the banner sentence. */
export function errorSupportDetails(error: unknown): string | null {
  if (error instanceof HttpApiError) {
    const parts = [
      error.code === 'HTTP_ERROR' ? `HTTP ${error.status}` : error.code,
      error.requestId ? `request ${error.requestId}` : null,
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : null;
  }
  return null;
}

/** Banner payload: the plain sentence plus the optional details shown behind "Details for support". */
export function toErrorBanner(error: unknown): { message: string; details: string | null } {
  return { message: describeHttpError(error), details: errorSupportDetails(error) };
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

  /**
   * Exchange a Firebase ID token for a Yippilo session cookie. The backend verifies the ID token
   * with Firebase Admin, finds or creates the account, and issues a normal YIPPILO_SESSION cookie.
   */
  firebaseLogin(idToken: string): Promise<SessionResponse> {
    return this.request<SessionResponse>('/api/v1/auth/firebase-login', {
      method: 'POST',
      body: { idToken },
    });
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

  updateProfile(patch: UpdateProfileRequest): Promise<UserDto> {
    return this.request<UserDto>('/api/v1/users/me', { method: 'PUT', body: patch });
  }

  /** Permanently deletes the account (password + "DELETE" confirmation) and all its content. */
  deleteAccount(body: DeleteAccountRequest): Promise<void> {
    return this.request<void>('/api/v1/users/me', { method: 'DELETE', body });
  }

  /** Video Library: generated + published videos with targets, failures and retry affordances. */
  videoLibrary(params: { status?: string; platform?: string; limit?: number } = {}): Promise<VideoLibraryItemDto[]> {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.platform) query.set('platform', params.platform);
    if (params.limit) query.set('limit', String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<VideoLibraryItemDto[]>(`/api/v1/videos/library${suffix}`);
  }

  /** Publishes a rendered video immediately to the selected accounts with generated copy. */
  publishNow(videoId: string, socialAccountIds: string[]): Promise<PublishNowTargetDto[]> {
    const body: PublishNowRequest = { socialAccountIds };
    return this.request<PublishNowTargetDto[]>(`/api/v1/videos/${videoId}/publish-now`, {
      method: 'POST',
      body,
    });
  }

  /** Admin Usage Dashboard (ADMIN only): platform-wide usage, spend and ROI for a time range. */
  adminUsageOverview(
    params: { range?: string; from?: string; to?: string; bucket?: string } = {},
  ): Promise<AdminUsageOverviewDto> {
    const query = new URLSearchParams();
    if (params.range) query.set('range', params.range);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.bucket) query.set('bucket', params.bucket);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<AdminUsageOverviewDto>(`/api/v1/admin/usage/overview${suffix}`);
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

  /** An empty map removes the manual prices and goes back to the provider's own. */
  setModelPricing(id: string, prices: Record<string, number>): Promise<ProviderModelDto> {
    return this.request<ProviderModelDto>(`/api/v1/models/${id}/pricing`, {
      method: 'PUT',
      body: prices,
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

  /* ---------------- Guided journey, series ---------------- */

  listUncertainReservations(): Promise<UncertainReservationDto[]> {
    return this.request<UncertainReservationDto[]>('/api/v1/billing/uncertain-reservations');
  }

  confirmProviderCost(id: string, actualCost: number, reason: string): Promise<void> {
    return this.request<void>(`/api/v1/billing/uncertain-reservations/${encodeURIComponent(id)}/confirm-cost`, {
      method: 'POST',
      body: { actualCost, reason },
    });
  }

  /** Predefined presets for the guided create-a-video journey (niches, voices, music, styles…). */
  journeyOptions(): Promise<JourneyOptionsDto> {
    return this.request<JourneyOptionsDto>('/api/v1/journey/options');
  }

  /**
   * Provider-generated voice sample for the guided journey: the studio voice's real provider voice
   * id speaking the chosen language. The response is audio (`audio/*`), not JSON, so it is read as
   * a Blob for direct playback.
   */
  async previewJourneyVoice(voiceId: string, language: string): Promise<Blob> {
    const headers: Record<string, string> = {
      Accept: 'audio/*',
      'Content-Type': 'application/json',
    };
    let token = readCookie(CSRF_COOKIE);
    if (!token) {
      await this.fetchCsrfToken();
      token = readCookie(CSRF_COOKIE);
    }
    if (token) headers[CSRF_HEADER] = token;
    const response = await fetch(
      `${this.baseUrl}/api/v1/journey/voices/${encodeURIComponent(voiceId)}/preview`,
      { method: 'POST', headers, body: JSON.stringify({ language }), credentials: 'include' },
    );
    if (!response.ok) {
      const error = await toApiError(response);
      if (error.status === 401) notifyUnauthorized();
      throw error;
    }
    return response.blob();
  }

  listSeries(mode: 'SERIES' | 'ONE_TIME' | 'ALL' = 'SERIES'): Promise<SeriesDto[]> {
    return this.request<SeriesDto[]>(`/api/v1/series?mode=${mode}`);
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

  /* ---------------- Media uploads ---------------- */

  uploadMedia(input: UploadMediaInput): Promise<MediaAssetDto> {
    const form = new FormData();
    form.append('file', input.file, input.file.name);
    if (input.label) form.append('label', input.label);
    if (input.license) form.append('license', input.license);
    if (input.attribution) form.append('attribution', input.attribution);
    if (input.kind) form.append('kind', input.kind);
    return this.request<MediaAssetDto>('/api/v1/media/upload', { method: 'POST', formData: form });
  }

  /** Same-origin URL that answers with a 302 to a short-lived signed object URL. */
  mediaDownloadUrl(id: string): string {
    return `${this.baseUrl}/api/v1/media/${id}/download`;
  }

  /* ---------------- Video library ---------------- */

  getVideo(id: string): Promise<VideoProjectDto> {
    return this.request<VideoProjectDto>(`/api/v1/videos/${id}`);
  }

  deleteVideo(id: string): Promise<void> {
    return this.request<void>(`/api/v1/videos/${id}`, { method: 'DELETE' });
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

  adminExchangeRate(): Promise<ExchangeRateDto> {
    return this.request<ExchangeRateDto>('/api/v1/admin/usage/exchange-rate');
  }

  adminProviderBilling(
    params: { range?: string; refresh?: boolean } = {},
  ): Promise<ProviderBillingDto[]> {
    const query = new URLSearchParams();
    if (params.range) query.set('range', params.range);
    if (params.refresh) query.set('refresh', 'true');
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<ProviderBillingDto[]>(`/api/v1/admin/usage/billing${suffix}`);
  }

  getFirebaseStorage(): Promise<FirebaseStorageDto> {
    return this.request<FirebaseStorageDto>('/api/v1/admin/firebase-storage');
  }

  saveFirebaseStorage(body: SaveFirebaseStorageRequest): Promise<FirebaseStorageDto> {
    return this.request<FirebaseStorageDto>('/api/v1/admin/firebase-storage', {
      method: 'PUT',
      body,
    });
  }

  clearFirebaseStorage(): Promise<void> {
    return this.request<void>('/api/v1/admin/firebase-storage', { method: 'DELETE' });
  }

  getGoogleCloudBilling(): Promise<GoogleCloudBillingDto> {
    return this.request<GoogleCloudBillingDto>('/api/v1/admin/google-cloud-billing');
  }

  saveGoogleCloudBilling(body: SaveGoogleCloudBillingRequest): Promise<GoogleCloudBillingDto> {
    return this.request<GoogleCloudBillingDto>('/api/v1/admin/google-cloud-billing', {
      method: 'PUT',
      body,
    });
  }

  clearGoogleCloudBilling(): Promise<void> {
    return this.request<void>('/api/v1/admin/google-cloud-billing', { method: 'DELETE' });
  }

  /* ---------------- Social accounts, OAuth apps, media delivery ---------------- */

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

  retryPublishingJob(id: string): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/retry`, {
      method: 'POST',
    });
  }

  reconcilePublishingJob(id: string, published: boolean, externalPostId: string | null, reason: string): Promise<PublishingJobDto> {
    return this.request<PublishingJobDto>(`/api/v1/publishing/jobs/${id}/reconcile`, {
      method: 'POST',
      body: { published, externalPostId, reason },
    });
  }

  /* ---------------- Automation ---------------- */

  listAutomationConfigs(): Promise<AutomationConfigDto[]> {
    return this.request<AutomationConfigDto[]>('/api/v1/automation/configurations');
  }

  createAutomationConfig(body: AutomationConfigRequest): Promise<AutomationConfigDto> {
    return this.request<AutomationConfigDto>('/api/v1/automation/configurations', {
      method: 'POST',
      body,
    });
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
    return this.request<AutomationRunDto[]>(
      `/api/v1/automation/runs${seriesId ? `?seriesId=${encodeURIComponent(seriesId)}` : ''}`,
    );
  }

  retryAutomationRun(runId: string): Promise<AutomationRunDto> {
    return this.request<AutomationRunDto>(`/api/v1/automation/runs/${runId}/retry`, { method: 'POST' });
  }

  /**
   * One run's live status. A manual run answers as soon as it is recorded (RUNNING) and executes
   * in the background, so the studio polls this instead of holding one request open for the whole
   * render.
   */
  getAutomationRun(runId: string): Promise<AutomationRunDto> {
    return this.request<AutomationRunDto>(`/api/v1/automation/runs/${encodeURIComponent(runId)}`);
  }

  /* ---------------- Admin settings ---------------- */

  getQualityGate(): Promise<QualityGateSettingsDto> {
    return this.request<QualityGateSettingsDto>('/api/v1/admin/settings/quality-gate');
  }

  updateQualityGate(enabled: boolean): Promise<QualityGateSettingsDto> {
    return this.request<QualityGateSettingsDto>('/api/v1/admin/settings/quality-gate', {
      method: 'PUT',
      body: { enabled },
    });
  }




  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = { Accept: 'application/json' };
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

/**
 * Banner sentence for a problem response. Validation failures carry the offending fields
 * ("name: size must be between 0 and 160"), and they belong in the sentence so the creator knows
 * what to fix instead of guessing.
 */
export function problemMessage(problem: Partial<ProblemDetails> | null): string {
  const detail =
    problem?.detail ??
    problem?.title ??
    'The studio answered with an unexpected error. Please try again in a moment.';
  const fieldErrors = (problem?.errors ?? [])
    .map((entry) => entry?.trim())
    .filter((entry): entry is string => !!entry);
  return fieldErrors.length ? `${detail} ${fieldErrors.join('; ')}` : detail;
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
    message: problemMessage(problem),
  });
}
