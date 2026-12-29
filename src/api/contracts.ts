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

/** POST /api/v1/auth/register — controlled registration (display name + password ≥ 10 chars). */
export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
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
  validationDetail?: string | null;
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

/* ------------------------------------------------------------------ */
/* Phase 4 — content studio (SRS §7.3, OpenAPI Content/Job schemas)     */
/* ------------------------------------------------------------------ */

export type ApprovalModeDto =
  | 'FULLY_CONTROLLED'
  | 'AI_WITH_REVIEW'
  | 'REVIEW_BEFORE_PUBLISH'
  | 'FULLY_AUTOMATED';

export type AspectRatioDto = '9:16' | '16:9' | '1:1';

export interface NicheDto {
  id: string;
  name: string;
  description?: string | null;
}

export interface NicheRequest {
  name: string;
  description?: string;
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

export interface SeriesDto {
  id: string;
  workspaceId: string;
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
  automationEnabled: boolean;
  approvalMode: ApprovalModeDto;
  schedule: SeriesScheduleDto;
  budget: SeriesBudgetDto;
  createdAt: string;
}

export interface CreateSeriesRequest {
  projectId: string;
  name: string;
  nicheName: string;
  language: string;
  tone: string;
  audience: string;
  targetDurationSeconds: number;
  aspectRatio: AspectRatioDto;
  visualStyle: string;
  narrationVoice?: string;
  approvalMode: ApprovalModeDto;
  schedule?: SeriesScheduleDto;
  budget?: SeriesBudgetDto;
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
  automationEnabled?: boolean;
  approvalMode?: ApprovalModeDto;
  schedule?: SeriesScheduleDto;
  budget?: SeriesBudgetDto;
}

export interface TopicDto {
  id: string;
  seriesId: string;
  workspaceId: string;
  title: string;
  angle: string;
  score: number;
  status: 'IDEA' | 'SELECTED' | 'USED';
  createdAt: string;
}

export interface GenerateTopicsRequest {
  seriesId: string;
  count?: number;
  idempotencyKey?: string;
}

export interface SceneBreakdownDto {
  id: string;
  index: number;
  narration: string;
  visualPrompt: string;
  durationSeconds: number;
}

export interface ScriptVersionDto {
  id: string;
  version: number;
  note: string;
  wordCount: number;
  estimatedDurationSeconds: number;
  body: string;
  createdAt: string;
}

export interface ScriptDto {
  id: string;
  workspaceId: string;
  seriesId: string;
  topicId: string;
  title: string;
  body: string;
  version: number;
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
  wordCount: number;
  estimatedDurationSeconds: number;
  scenes: SceneBreakdownDto[];
  versions: ScriptVersionDto[];
  createdAt: string;
  updatedAt: string;
}

export interface GenerateScriptRequest {
  topicId: string;
  idempotencyKey?: string;
}

export interface UpdateScriptRequest {
  body: string;
}

export interface SaveVersionRequest {
  note: string;
}

export interface HookResponse {
  hook: string;
}

export interface PlatformMetadataDto {
  scriptId: string;
  youtube: Record<string, unknown>;
  facebook: Record<string, unknown>;
  instagram: Record<string, unknown>;
}

export interface PromptTemplateVersionDto {
  id: string;
  version: number;
  content: string;
  createdBy?: string | null;
  createdAt: string;
}

export interface PromptTemplateDto {
  id: string;
  templateKey: string;
  kind: 'TOPIC' | 'SCRIPT' | 'REWRITE' | 'HOOK' | 'METADATA';
  activeVersion: number;
  content: string;
  versions: PromptTemplateVersionDto[];
}

export interface PromptTemplateRequest {
  templateKey: string;
  kind: string;
  content: string;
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

export interface JobPageDto {
  items: JobDto[];
  page: number;
  size: number;
  totalElements: number;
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

export interface MediaAssetPageDto {
  items: MediaAssetDto[];
  page: number;
  size: number;
  totalElements: number;
}

export interface MediaVersionDto {
  id: string;
  assetId: string;
  version: number;
  objectKey: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256: string;
  provenance: string;
  licensing?: string | null;
  attribution?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface UploadMediaInput {
  file: File;
  label?: string;
  license?: string;
  attribution?: string;
  kind?: MediaKindDto;
}

export interface GenerateImageRequest {
  prompt?: string;
  seriesId?: string;
  scriptId?: string;
  sceneId?: string;
  style?: string;
  width?: number;
  height?: number;
  idempotencyKey?: string;
}

export interface GenerateVideoClipRequest {
  prompt?: string;
  seriesId?: string;
  scriptId?: string;
  sceneId?: string;
  durationSeconds?: number;
  style?: string;
  idempotencyKey?: string;
}

export type AudioKindDto = 'AUDIO' | 'MUSIC' | 'SUBTITLE';

export interface GenerateAudioRequest {
  kind: AudioKindDto;
  text?: string;
  prompt?: string;
  voice?: string;
  language?: string;
  durationSeconds?: number;
  style?: string;
  assetId?: string;
  seriesId?: string;
  scriptId?: string;
  sceneId?: string;
  idempotencyKey?: string;
}

export interface RegenerateMediaRequest {
  idempotencyKey?: string;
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
  brandWatermark: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVideoRequest {
  scriptId: string;
  title?: string;
}

export interface UpdateVideoRequest {
  title?: string;
  aspectRatio?: AspectRatioDto;
  resolution?: '720p' | '1080p';
  fps?: 24 | 30;
  subtitleStyle?: SubtitleStyleDto;
  brandWatermark?: boolean;
  musicTrackId?: string;
  clearMusicTrack?: boolean;
  narrationTrackId?: string;
  clearNarrationTrack?: boolean;
}

export interface ManifestSceneRequest {
  id: string;
  durationSeconds?: number;
  visualType?: VisualTypeDto;
  assetId?: string;
  motionEffect?: MotionEffectDto;
  transition?: TransitionKindDto;
  narration?: string;
  subtitle?: string;
}

export interface SceneManifestRequest {
  revision: number;
  aspectRatio?: AspectRatioDto;
  resolution?: '720p' | '1080p';
  fps?: 24 | 30;
  scenes: ManifestSceneRequest[];
}

export interface AddSceneRequest {
  assetId: string;
  durationSeconds?: number;
  subtitle?: string;
}

export interface UpdateSceneRequest {
  durationSeconds?: number;
  assetId?: string;
  motionEffect?: MotionEffectDto;
  transition?: TransitionKindDto;
  narration?: string;
  subtitle?: string;
}

export interface ReorderScenesRequest {
  sceneIds: string[];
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
export type MediaDeliveryModeDto =
  | 'DIRECT_PUBLIC_HTTPS'
  | 'TEMPORARY_SIGNED_HOSTING'
  | 'HOSTED_RELAY';
export type PublishingStatusDto =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'APPROVAL_REQUIRED'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'FAILED'
  | 'CANCELLED';
export type ApprovalStatusDto = 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED';
export type PublishingPrivacyDto = 'PRIVATE' | 'UNLISTED' | 'PUBLIC';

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
  /** ENVIRONMENT = deployment variables, APP_SETTINGS = stored in-app by an administrator. */
  credentialSource?: 'ENVIRONMENT' | 'APP_SETTINGS' | 'NONE';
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
  source: 'ENVIRONMENT' | 'APP_SETTINGS' | 'NONE';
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

export interface MediaDeliveryConfigDto {
  mode: MediaDeliveryModeDto;
  publicBaseUrl?: string | null;
  signedUrlTtlSeconds: number;
  reachabilityVerifiedAt?: string | null;
  ready: boolean;
  detail: string;
}

export interface UpdateMediaDeliveryRequest {
  mode: MediaDeliveryModeDto;
  publicBaseUrl?: string | null;
  signedUrlTtlSeconds?: number;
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

export interface PublishingAttemptDto {
  id: string;
  attemptNumber: number;
  status: string;
  externalPostId?: string | null;
  detail?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface PublishingJobDetailDto {
  job: PublishingJobDto;
  attempts: PublishingAttemptDto[];
}

export interface PublishingJobPageDto {
  items: PublishingJobDto[];
  page: number;
  size: number;
  totalElements: number;
}

export interface CreatePublishingJobRequest {
  videoProjectId: string;
  socialAccountId: string;
  scheduledAt: string;
  caption?: string;
  title?: string;
  privacy?: PublishingPrivacyDto;
  requireApproval?: boolean;
  idempotencyKey?: string;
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
export type NotificationLevelDto = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';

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

export interface NotificationDto {
  id: string;
  level: NotificationLevelDto;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface ReschedulePublishingRequest {
  scheduledAt: string;
}

/* ------------------------------------------------------------------ */
/* Phase 9 — billing ledger, usage, dashboard, analytics, settings     */
/* ------------------------------------------------------------------ */

export type BillingLedgerDto = 'BYOK' | 'MANAGED';
export type CreditTransactionTypeDto = 'RESERVE' | 'DEBIT' | 'RELEASE' | 'REFUND' | 'TOPUP';
export type ReconciliationOutcomeDto = 'RECONCILED' | 'RELEASED' | 'REFUNDED' | 'FAILED';
export type MetricsAvailabilityDto = 'AVAILABLE' | 'PARTIAL' | 'UNAVAILABLE';
export type AiBillingModeDto = 'HYBRID' | 'BYOK_ONLY';

export interface BillingAccountDto {
  id: string;
  workspaceId: string;
  ledger: BillingLedgerDto;
  currency: string;
  balance: number;
  createdAt: string;
}

export interface CreditPositionDto {
  currency: string;
  available: number;
  reserved: number;
}

export interface CreditBalanceDto {
  managedCredits: CreditPositionDto[];
  gatewayConfigured: boolean;
}

export interface CreditTransactionDto {
  id: string;
  billingAccountId: string;
  ledger: BillingLedgerDto;
  transactionType: CreditTransactionTypeDto;
  amount: number;
  currency: string;
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface CreditTransactionPageDto {
  items: CreditTransactionDto[];
  page: number;
  size: number;
  totalElements: number;
}

export interface ReconciliationEntryDto {
  id: string;
  reservationId?: string | null;
  referenceId: string;
  ledger: BillingLedgerDto;
  estimatedAmount: number;
  actualAmount?: number | null;
  releasedAmount: number;
  currency: string;
  outcome: ReconciliationOutcomeDto;
  createdAt: string;
}

export interface UsageRecordDto {
  id: string;
  providerId: string;
  modelId?: string | null;
  task: string;
  billingMode: BillingLedgerDto;
  inputTokens?: number | null;
  outputTokens?: number | null;
  estimatedCost: number;
  actualCost?: number | null;
  costType: 'ACTUAL' | 'ESTIMATED';
  currency: string;
  createdAt: string;
}

export interface UsageRecordPageDto {
  items: UsageRecordDto[];
  page: number;
  size: number;
  totalElements: number;
}

export interface ActivityEventDto {
  id: string;
  at: string;
  kind: string;
  message: string;
}

export interface DashboardSummaryDto {
  totalVideos: number;
  generatedVideos: number;
  publishedVideos: number;
  upcomingPublishing: PublishingJobDto[];
  providerHealth: ProviderDto[];
  automationActive: number;
  aiExpenditure: Record<string, unknown>;
  recentActivity: ActivityEventDto[];
}

export interface AnalyticsOverviewDto {
  totalViews: number;
  totalWatchTimeMinutes: number;
  publishSuccessRate: number;
  audienceGrowth: Array<Record<string, unknown>>;
  publishedPosts: Array<Record<string, unknown>>;
  metricsAvailability: MetricsAvailabilityDto;
}

export interface SystemSettingsDto {
  encryptionKeyVersion: string;
  renderWorkerConcurrency: number;
  aiBillingMode: AiBillingModeDto;
  videoRenderer: string;
  storageBucket: string;
  apiMode: string;
}
