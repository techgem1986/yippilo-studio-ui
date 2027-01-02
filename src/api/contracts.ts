/**
 * Transport DTOs matching `yippilo-studio-service/yippilo-studio-api/src/main/resources/openapi/
 * yippilo-studio-api.yaml`. Only the endpoints the creator and admin screens call are modelled
 * here, so every type in this file is reachable from `src/api/http-client.ts`.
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
  csrfToken?: string | null;
  sessionExpiresAt?: string | null;
}

export interface UpdateProfileRequest {
  displayName?: string;
  email?: string;
  preferences?: Record<string, unknown>;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** POST /api/v1/auth/register — controlled registration (display name + password ≥ 10 chars). */
export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
}

/* ------------------------------------------------------------------ */
/* Phase 3 — AI provider hub (SRS §7.2, OpenAPI Provider/Credential)   */
/* ------------------------------------------------------------------ */

export type CapabilityDto = 'TEXT' | 'IMAGE' | 'VIDEO' | 'SPEECH' | 'TRANSCRIBE' | 'MUSIC' | 'VISION';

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
  validationDetail?: string | null;
  lastValidatedAt?: string | null;
  enabled: boolean;
  monthlyBudgetUsd: number;
  spentUsd: number;
}

export interface AddCredentialRequest {
  providerId: string;
  credentialName: string;
  billingMode: 'BYOK';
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
  | 'MUSIC_GENERATION'
  | 'VISUAL_CHECK';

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

/* ------------------------------------------------------------------ */
/* Phase 4 — content studio (SRS §7.3, OpenAPI Content/Job schemas)     */
/* ------------------------------------------------------------------ */

export type ApprovalModeDto =
  | 'FULLY_CONTROLLED'
  | 'AI_WITH_REVIEW'
  | 'REVIEW_BEFORE_PUBLISH'
  | 'FULLY_AUTOMATED';

export type AspectRatioDto = '9:16' | '16:9' | '1:1';

/** GET /api/v1/journey/options — predefined presets for the guided create-a-video journey. */
export interface JourneyOptionsDto {
  niches: { id: string; name: string; description: string; tone: string; audience: string }[];
  languages: { code: string; label: string; flag: string; speech: string }[];
  voices: { id: string; name: string; gender: 'Male' | 'Female'; style: string }[];
  musicPresets: { id: string; name: string; description: string }[];
  artStyles: { id: string; name: string; promptHint: string; previewUrl?: string }[];
  captionStyles: { id: string; name: string; wordByWord: boolean }[];
  visualEffects: { id: string; name: string; description: string }[];
  durations: { id: string; label: string; targetSeconds: number }[];
}

export interface SeriesScheduleDto {
  frequency: 'DAILY' | 'WEEKLY';
  daysOfWeek: number[];
  timeOfDay: string;
}

export interface SeriesBudgetDto {
  dailyLimit: number;
  monthlyLimit: number;
  currency: string;
}

export type SeriesModeDto = 'SERIES' | 'ONE_TIME';

export interface SeriesDto {
  id: string;
  userId: string;
  mode: SeriesModeDto;
  projectId: string;
  name: string;
  nicheId?: string | null;
  nicheName?: string | null;
  language: string;
  tone: string;
  audience: string;
  targetDurationSeconds: number;
  aspectRatio: AspectRatioDto;
  visualStyle: string;
  narrationVoice: string;
  backgroundMusic?: string[];
  captionStyle?: string;
  visualEffects?: string[];
  automationEnabled: boolean;
  approvalMode: ApprovalModeDto;
  schedule: SeriesScheduleDto;
  budget: SeriesBudgetDto;
  brandingEnabled?: boolean;
  brandName?: string;
  brandLogoAssetId?: string;
  /** True when the video opens with the two-second welcome frame instead of the first story beat. */
  brandIntroEnabled?: boolean;
  createdAt: string;
}

export interface CreateSeriesRequest {
  name?: string;
  mode?: SeriesModeDto;
  nicheName: string;
  language: string;
  tone: string;
  audience: string;
  targetDurationSeconds: number;
  aspectRatio: AspectRatioDto;
  visualStyle: string;
  narrationVoice?: string;
  backgroundMusic?: string[];
  captionStyle?: string;
  visualEffects?: string[];
  approvalMode: ApprovalModeDto;
  schedule?: SeriesScheduleDto;
  budget?: SeriesBudgetDto;
  brandingEnabled?: boolean;
  brandName?: string;
  brandLogoAssetId?: string;
  /** Omitted or false renders story-first: the first story beat is visible from the first frame. */
  brandIntroEnabled?: boolean;
}

export interface UpdateSeriesRequest {
  name?: string;
  language?: string;
  tone?: string;
  audience?: string;
  targetDurationSeconds?: number;
  aspectRatio?: AspectRatioDto;
  visualStyle?: string;
  narrationVoice?: string;
  backgroundMusic?: string[];
  captionStyle?: string;
  visualEffects?: string[];
  automationEnabled?: boolean;
  approvalMode?: ApprovalModeDto;
  schedule?: SeriesScheduleDto;
  budget?: SeriesBudgetDto;
  brandingEnabled?: boolean;
  brandName?: string;
  brandLogoAssetId?: string;
  /** Omitted keeps the current opening policy. */
  brandIntroEnabled?: boolean;
}

export interface JobDto {
  id: string;
  jobType: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  progress: number;
  entityId?: string | null;
  message?: string | null;
  queue: string;
  error?: string | null;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------------------------------------------ */
/* Phase 5 — media library (SRS §7.3, OpenAPI Media schemas)            */
/* ------------------------------------------------------------------ */

export type MediaKindDto = 'IMAGE' | 'VIDEO_CLIP' | 'AUDIO' | 'MUSIC' | 'SUBTITLE';

export interface MediaAssetDto {
  id: string;
  workspaceId: string;
  kind: MediaKindDto;
  label: string;
  prompt: string;
  providerId?: string | null;
  modelId?: string | null;
  source: 'AI' | 'UPLOAD' | 'STOCK';
  licensing?: string | null;
  attribution?: string | null;
  provenance: string;
  contentType: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  durationSeconds?: number | null;
  costUsd: number;
  costType: 'ACTUAL' | 'ESTIMATED';
  currentVersion: number;
  seriesId?: string | null;
  scriptId?: string | null;
  sceneId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UploadMediaInput {
  file: File;
  label?: string;
  license?: string;
  attribution?: string;
  kind?: MediaKindDto;
}

/* ------------------------------------------------------------------ */
/* Phase 6 — video projects, scene manifest and renders (OpenAPI Videos)*/
/* ------------------------------------------------------------------ */

export type MotionEffectDto = 'NONE' | 'SLOW_ZOOM_IN' | 'SLOW_ZOOM_OUT' | 'PAN_LEFT' | 'PAN_RIGHT';
export type TransitionKindDto = 'CUT' | 'FADE' | 'WIPE';
export type SubtitleStyleDto = 'CAPTION_BLOCK' | 'WORD_BY_WORD';
export type VideoProductionStatusDto =
  | 'DRAFT'
  | 'GENERATING'
  | 'RENDER_QUEUED'
  | 'RENDERING'
  | 'READY'
  | 'FAILED';
export type VisualTypeDto = 'IMAGE' | 'VIDEO';
export type RenderStatusDto = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
export type RenderQualityDto = 'DRAFT' | 'STANDARD' | 'HIGH';

export interface VideoSceneDto {
  id: string;
  sceneNumber: number;
  durationSeconds: number;
  visualType: VisualTypeDto;
  assetId?: string | null;
  motionEffect: MotionEffectDto;
  transition: TransitionKindDto;
  narration: string;
  subtitle: string;
}

export interface RenderRecordDto {
  id: string;
  version: number;
  status: RenderStatusDto;
  manifestRevision: number;
  quality: RenderQualityDto;
  aspectRatio: AspectRatioDto;
  resolution: '720p' | '1080p';
  fps: number;
  renderer: string;
  durationSeconds?: number | null;
  sizeBytes?: number | null;
  sizeMb?: number | null;
  format: string;
  jobId?: string | null;
  retriedFromRenderId?: string | null;
  outputAvailable: boolean;
  thumbnailAvailable: boolean;
  failedReason?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  createdAt: string;
  /** Publish quality gate report (FR-VID-015): `publishable` plus `findings` with code/blocking/detail. */
  qualityReport?: QualityReportDto | Record<string, unknown>;
}

/** One publish quality gate finding stored on a render. */
export interface QualityFindingDto {
  code: string;
  blocking: boolean;
  detail: string;
  /** PASS / FAIL / UNKNOWN — a check that could not run is never a pass. */
  status?: 'PASS' | 'FAIL' | 'UNKNOWN';
}

export interface QualityReportDto {
  publishable: boolean;
  findings: QualityFindingDto[];
  /** Version of the checks that produced the report; a stale report cannot authorize a publish. */
  checkVersion?: string;
  /** PASS / FAIL / UNKNOWN over the whole report. */
  status?: 'PASS' | 'FAIL' | 'UNKNOWN';
  /** Codes of every check that ran, so an unchecked check is distinguishable from a passing one. */
  checks?: string[];
  /** The render and output object the report was computed for. */
  renderId?: string;
  outputObjectKey?: string;
}

export interface VideoProjectDto {
  id: string;
  workspaceId: string;
  seriesId?: string | null;
  scriptId?: string | null;
  title: string;
  productionStatus: VideoProductionStatusDto;
  aspectRatio: AspectRatioDto;
  resolution: '720p' | '1080p';
  fps: number;
  manifestRevision: number;
  scenes: VideoSceneDto[];
  renders: RenderRecordDto[];
  musicTrackId?: string | null;
  narrationTrackId?: string | null;
  subtitleStyle: SubtitleStyleDto;
  /** Journey caption style id (for example karaoke); empty keeps the subtitleStyle look. */
  captionStyle?: string;
  brandWatermark: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RenderVideoRequest {
  quality?: RenderQualityDto;
  idempotencyKey?: string;
}

/* ------------------------------------------------------------------ */
/* Phase 7 — social accounts, media delivery and publishing (OpenAPI    */
/* Social + Publishing)                                                 */
/* ------------------------------------------------------------------ */

export type SocialPlatformDto = 'YOUTUBE' | 'FACEBOOK' | 'INSTAGRAM';
export type AuthorizationStatusDto = 'CONNECTED' | 'EXPIRED' | 'PENDING' | 'REVOKED';
export type PublishingStatusDto =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'APPROVAL_REQUIRED'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'FAILED'
  | 'CANCELLED';
export type ApprovalStatusDto = 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED';

export interface SocialAccountDto {
  id: string;
  workspaceId: string;
  platform: SocialPlatformDto;
  externalAccountId: string;
  accountName: string;
  accountType: string;
  authorizationStatus: AuthorizationStatusDto;
  tokenExpiresAt?: string | null;
  scopes: string[];
  lastError?: string | null;
  createdAt: string;
}

export interface ConnectAccountRequest {
  mode?: string;
  accountName?: string;
}

/** OAuth readiness for one publish destination (GET /social/platforms). */
export interface SocialPlatformReadinessDto {
  platform: SocialPlatformDto;
  provider?: string | null;
  configured: boolean;
  /** APP_SETTINGS = stored in-app by an administrator. */
  credentialSource?: 'APP_SETTINGS' | 'NONE';
  /** Exact callback URI the provider app must have registered. */
  redirectUri?: string;
  /** Authorization endpoint the provider will redirect to (a localhost URL means a dev stub). */
  authorizationEndpoint?: string | null;
  scopes: string[];
}

/** Platform-level OAuth developer app (one Google/Meta app serves every workspace; ADMIN). */
export interface SocialOAuthAppDto {
  provider: 'google' | 'meta';
  clientId?: string | null;
  secretConfigured: boolean;
  source: 'APP_SETTINGS' | 'NONE';
  updatedAt?: string | null;
}

export interface SaveSocialOAuthAppRequest {
  clientId: string;
  clientSecret: string;
}

export interface OAuthStartDto {
  platform: SocialPlatformDto;
  authorizationUrl: string;
  stateExpiresAt: string;
  scopes: string[];
}

export interface PublishingJobDto {
  id: string;
  workspaceId: string;
  videoProjectId: string;
  socialAccountId: string;
  platform: SocialPlatformDto;
  scheduledAt: string;
  status: PublishingStatusDto;
  approvalStatus: ApprovalStatusDto;
  externalPostId?: string | null;
  retryCount: number;
  lastError?: string | null;
  caption?: string | null;
  title?: string | null;
  privacy?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------------------------------------------ */
/* Phase 8 — automation, scheduling, notifications (OpenAPI Automation */
/* + System)                                                           */
/* ------------------------------------------------------------------ */

export type AutomationFrequencyDto = 'DAILY' | 'WEEKLY';
export type AutomationApprovalModeDto = 'MANUAL' | 'AUTOMATIC';
export type AutomationStageDto =
  | 'TOPIC_GENERATION'
  | 'SCRIPT_GENERATION'
  | 'SCRIPT_APPROVAL'
  | 'VIDEO_PROJECT'
  | 'MEDIA_GENERATION'
  | 'VIDEO_APPROVAL'
  | 'RENDERING'
  | 'PUBLISHING'
  | 'COMPLETED';
export type AutomationRunOutcomeDto = 'RUNNING' | 'SUCCEEDED' | 'FAILED';

export interface UncertainReservationDto {
  id: string;
  userId: string;
  providerId: string;
  credentialId: string;
  seriesId?: string | null;
  task: string;
  reservedAmount: number;
  currency: string;
  createdAt: string;
}

export interface AutomationConfigDto {
  id: string;
  workspaceId: string;
  seriesId: string;
  enabled: boolean;
  paused: boolean;
  frequency: AutomationFrequencyDto;
  timeOfDay: string;
  daysOfWeek: number[];
  timezone: string;
  destinations: SocialPlatformDto[];
  socialAccountIds?: string[];
  autoPublish: boolean;
  scriptApproval: AutomationApprovalModeDto;
  videoApproval: AutomationApprovalModeDto;
  publishingApproval: AutomationApprovalModeDto;
  budget: Record<string, unknown>;
  nextRunAt?: string | null;
  lastRunAt?: string | null;
  pauseReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationConfigRequest {
  seriesId: string;
  enabled?: boolean;
  frequency: AutomationFrequencyDto;
  timeOfDay: string;
  daysOfWeek?: number[];
  timezone: string;
  destinations?: SocialPlatformDto[];
  socialAccountIds?: string[];
  autoPublish?: boolean;
  scriptApproval?: AutomationApprovalModeDto;
  videoApproval?: AutomationApprovalModeDto;
  publishingApproval?: AutomationApprovalModeDto;
  budget?: Record<string, unknown>;
}

export interface AutomationRunDto {
  id: string;
  configId: string;
  seriesId: string;
  scheduledFor: string;
  startedAt: string;
  trigger: string;
  outcome: AutomationRunOutcomeDto;
  stage: AutomationStageDto;
  producedScriptId?: string | null;
  producedVideoId?: string | null;
  note?: string | null;
  finishedAt?: string | null;
}

/* ------------------------------------------------------------------ */
/* Phase 9 — billing ledger, usage, dashboard, analytics, settings     */
/* ------------------------------------------------------------------ */

export interface QualityGateSettingsDto {
  qualityGateEnabled: boolean;
}

/* ------------------------------------------------------------------ */
/* Persona redesign (V020) — account-scoped admin and library DTOs       */
/* ------------------------------------------------------------------ */

/** Usage maps are keyed by unit (token, image, character, second, minute). A null cost is unknown, not zero. */
export interface AdminUsageTotalsDto {
  calls: number;
  failedCalls: number;
  unpricedCalls: number;
  actualUsage: Record<string, number>;
  estimatedUsage: Record<string, number>;
  estimatedCost?: number | null;
  actualCost?: number | null;
}

export interface AdminUsageBreakdownDto {
  key: string;
  label: string;
  usage: AdminUsageTotalsDto;
}

export interface AdminUsageTimePointDto {
  bucketStart: string;
  calls: number;
  estimatedSpend: number;
  videosCreated: number;
  videosPublished: number;
}

export interface AdminUsageOverviewDto {
  from: string;
  to: string;
  range: 'LAST_24_HOURS' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'LAST_2_MONTHS';
  bucket: 'HOUR' | 'DAY' | 'WEEK';
  videosCreated: number;
  videosPublished: number;
  terminalPublishingJobs: number;
  publishSuccessRate: number;
  totals: AdminUsageTotalsDto;
  avgEstimatedCostPerVideo?: number | null;
  avgActualCostPerVideo?: number | null;
  avgEstimatedCostPerPublishedVideo?: number | null;
  avgActualCostPerPublishedVideo?: number | null;
  byProvider: AdminUsageBreakdownDto[];
  byTask: AdminUsageBreakdownDto[];
  byModel: AdminUsageBreakdownDto[];
  timeseries: AdminUsageTimePointDto[];
}

export interface ExchangeRateDto {
  base: string;
  quote: string;
  rate?: number | null;
  asOf?: string | null;
}

export interface ProviderBillingDto {
  providerId: string;
  providerCode: string;
  providerName: string;
  consoleUrl: string;
  fetchedAt: string;
  report: {
    status: 'AVAILABLE' | 'NOT_CONFIGURED' | 'PERMISSION_REQUIRED' | 'UNAVAILABLE';
    message?: string | null;
    currency?: string | null;
    totalCost?: number | null;
    metrics: { label: string; value?: string | null; amount?: number | null; currency?: string | null }[];
    daily: { date: string; cost?: number | null; quantity?: number | null; unit?: string | null }[];
  };
}

export interface FirebaseStorageDto {
  configured: boolean;
  clientEmail?: string | null;
  projectId?: string | null;
  bucket?: string | null;
  updatedAt?: string | null;
}

export interface SaveFirebaseStorageRequest {
  serviceAccountJson: string;
  bucket: string;
}

export interface GoogleCloudBillingDto {
  configured: boolean;
  clientEmail?: string | null;
  projectId?: string | null;
  exportTable?: string | null;
  updatedAt?: string | null;
}

export interface SaveGoogleCloudBillingRequest {
  serviceAccountJson: string;
  exportTable: string;
}

export interface PublishTargetDto {
  jobId: string;
  platform: SocialPlatformDto;
  socialAccountId: string;
  accountName?: string | null;
  status: PublishingStatusDto;
  approvalStatus: ApprovalStatusDto;
  failureReason?: string | null;
  publishedAt?: string | null;
  externalPostId?: string | null;
  retryCount: number;
  scheduledAt: string;
  canRetry: boolean;
}

export interface VideoLibraryItemDto {
  videoId: string;
  title: string;
  productionStatus: VideoProductionStatusDto;
  aspectRatio: AspectRatioDto;
  durationSeconds: number | null;
  previewAvailable: boolean;
  thumbnailAvailable: boolean;
  failureReason?: string | null;
  canRetryRender: boolean;
  canRetryPublish: boolean;
  createdAt: string;
  updatedAt: string;
  publishTargets: PublishTargetDto[];
}

export interface PublishNowRequest {
  socialAccountIds: string[];
}

export interface PublishNowTargetDto {
  jobId: string;
  socialAccountId: string;
  platform: SocialPlatformDto;
  accountName: string;
  status: PublishingStatusDto;
  published: boolean;
  detail?: string | null;
  title: string;
  caption: string;
}

export interface DeleteAccountRequest {
  password: string;
  confirm: string;
}
