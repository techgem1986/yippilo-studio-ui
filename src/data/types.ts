/**
 * Yippilo Studio domain model.
 * Shapes follow docs/plan-finalized-srs-technical-design.md §6 (PostgreSQL design) and §7 (REST contract).
 */

export type Capability = 'TEXT' | 'IMAGE' | 'VIDEO' | 'SPEECH' | 'TRANSCRIBE' | 'MUSIC';

export type TaskType =
  | 'TOPIC_IDEATION'
  | 'SCRIPT_GENERATION'
  | 'IMAGE_GENERATION'
  | 'VIDEO_GENERATION'
  | 'VOICE_GENERATION'
  | 'SPEECH_TO_TEXT'
  | 'MUSIC_GENERATION';

export type Platform = 'YOUTUBE' | 'FACEBOOK' | 'INSTAGRAM';

export type BillingMode = 'BYOK' | 'MANAGED';

export type HealthStatus = 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';

export type ValidationStatus = 'VALID' | 'INVALID' | 'UNVALIDATED';

export type ApprovalMode =
  | 'FULLY_CONTROLLED'
  | 'AI_WITH_REVIEW'
  | 'REVIEW_BEFORE_PUBLISH'
  | 'FULLY_AUTOMATED';

export type JobType =
  | 'TOPIC_GENERATION'
  | 'SCRIPT_GENERATION'
  | 'IMAGE_GENERATION'
  | 'VIDEO_CLIP_GENERATION'
  | 'VOICE_GENERATION'
  | 'SUBTITLE_GENERATION'
  | 'VIDEO_RENDER'
  | 'PUBLISHING'
  | 'ANALYTICS_SYNC'
  | 'USAGE_RECONCILIATION';

export type JobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';

export type ProductionStatus = 'DRAFT' | 'GENERATING' | 'RENDER_QUEUED' | 'RENDERING' | 'READY' | 'FAILED';

export type PublishingStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'APPROVAL_REQUIRED'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'FAILED'
  | 'CANCELLED';

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED';

export type MotionEffect = 'NONE' | 'SLOW_ZOOM_IN' | 'SLOW_ZOOM_OUT' | 'PAN_LEFT' | 'PAN_RIGHT';

export type TransitionKind = 'CUT' | 'FADE' | 'WIPE';

export type AssetKind = 'IMAGE' | 'VIDEO_CLIP' | 'AUDIO' | 'MUSIC';

export type Ledger = 'BYOK' | 'MANAGED';

export type TransactionType = 'RESERVE' | 'DEBIT' | 'RELEASE' | 'REFUND' | 'TOPUP';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'MEMBER';
}

export interface Workspace {
  id: string;
  name: string;
  workspaceType: 'LOCAL' | 'TEAM';
  ownerId: string;
  timezone: string;
  currency: string;
}

/** §6.2 ai_providers */
export interface Provider {
  id: string;
  providerCode: string;
  providerName: string;
  vendor: string;
  baseUrl: string;
  authType: 'API_KEY' | 'OAUTH';
  enabled: boolean;
  supportedCapabilities: Capability[];
  health: HealthStatus;
  healthLatencyMs: number | null;
  createdAt: string;
  accent: string; // ui only
}

/** §6.2 provider_credentials — secrets never leave the mock layer, only maskedSecret is exposed */
export interface Credential {
  id: string;
  workspaceId: string;
  providerId: string;
  credentialName: string;
  billingMode: BillingMode;
  maskedSecret: string;
  encryptionKeyVersion: string;
  validationStatus: ValidationStatus;
  lastValidatedAt: string | null;
  enabled: boolean;
  monthlyBudgetUsd: number;
  spentUsd: number;
}

/** §6.2 provider_models */
export interface ProviderModel {
  id: string;
  providerId: string;
  externalModelId: string;
  displayName: string;
  modelType: Capability;
  capabilities: Capability[];
  pricing: {
    unit: string;
    inputPer1k?: number;
    outputPer1k?: number;
    perImage?: number;
    perSecond?: number;
    per1kChars?: number;
    perMinute?: number;
  };
  enabled: boolean;
  latencyMs: number;
}

export interface TaskMapping {
  task: TaskType;
  providerId: string | null;
  modelId: string | null;
  fallbackModelId: string | null;
  timeoutSeconds: number;
  maxRetries: number;
}

/** §6.2 content_series */
export interface Series {
  id: string;
  workspaceId: string;
  projectId: string;
  name: string;
  nicheName: string;
  language: string;
  tone: string;
  audience: string;
  targetDurationSeconds: number;
  aspectRatio: '9:16' | '16:9' | '1:1';
  visualStyle: string;
  narrationVoice: string;
  automationEnabled: boolean;
  approvalMode: ApprovalMode;
  schedule: { frequency: 'DAILY' | 'WEEKLY'; daysOfWeek: number[]; timeOfDay: string };
  budget: { dailyLimit: number; monthlyLimit: number; currency: string };
  createdAt: string;
  accent: string;
}

export interface Topic {
  id: string;
  seriesId: string;
  title: string;
  angle: string;
  score: number;
  status: 'IDEA' | 'SELECTED' | 'USED';
  createdAt: string;
}

export interface SceneBreakdown {
  id: string;
  index: number;
  narration: string;
  visualPrompt: string;
  durationSeconds: number;
}

export interface ScriptVersion {
  id: string;
  version: number;
  note: string;
  wordCount: number;
  estimatedDurationSeconds: number;
  body: string;
  createdAt: string;
}

export interface Script {
  id: string;
  seriesId: string;
  topicId: string;
  title: string;
  body: string;
  version: number;
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
  scenes: SceneBreakdown[];
  versions: ScriptVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  workspaceId: string;
  kind: AssetKind;
  label: string;
  prompt: string;
  providerId: string;
  modelId: string;
  source: 'AI' | 'UPLOAD' | 'STOCK';
  costUsd: number;
  durationSeconds: number | null;
  createdAt: string;
  gradient: string;
  provenance: string;
}

export interface VideoScene {
  id: string;
  sceneNumber: number;
  durationSeconds: number;
  visualType: 'IMAGE' | 'VIDEO';
  assetId: string;
  motionEffect: MotionEffect;
  transition: TransitionKind;
  narration: string;
  subtitle: string;
}

export interface RenderRecord {
  id: string;
  version: number;
  createdAt: string;
  status: JobStatus;
  resolution: string;
  durationSeconds: number;
  sizeMb: number;
  format: string;
  quality: 'DRAFT' | 'STANDARD' | 'HIGH';
  failedReason?: string;
}

/** §6.2 video_projects */
export interface VideoProject {
  id: string;
  workspaceId: string;
  seriesId: string | null;
  scriptId: string | null;
  title: string;
  productionStatus: ProductionStatus;
  aspectRatio: '9:16' | '16:9' | '1:1';
  resolution: '720p' | '1080p';
  fps: 24 | 30;
  scenes: VideoScene[];
  activeSceneId: string;
  renders: RenderRecord[];
  createdAt: string;
  updatedAt: string;
  accent: string;
  musicTrackId: string | null;
  subtitleStyle: 'CAPTION_BLOCK' | 'WORD_BY_WORD';
  brandWatermark: boolean;
}

/** §6.2 social_accounts */
export interface SocialAccount {
  id: string;
  workspaceId: string;
  platform: Platform;
  externalAccountId: string;
  accountName: string;
  accountType: string;
  authorizationStatus: 'CONNECTED' | 'EXPIRED' | 'PENDING';
  followers: number;
  tokenExpiresAt: string;
  createdAt: string;
}

/** §6.2 publishing_jobs */
export interface PublishingJob {
  id: string;
  workspaceId: string;
  videoProjectId: string;
  socialAccountId: string;
  platform: Platform;
  scheduledAt: string;
  status: PublishingStatus;
  approvalStatus: ApprovalStatus;
  externalPostId: string | null;
  retryCount: number;
  lastError: string | null;
  caption: string;
  createdAt: string;
}

/** §6.2 credit_transactions — immutable, append-only */
export interface CreditTransaction {
  id: string;
  billingAccountId: string;
  ledger: Ledger;
  transactionType: TransactionType;
  amount: number;
  currency: string;
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface Job {
  id: string;
  jobType: JobType;
  status: JobStatus;
  progress: number;
  createdAt: string;
  entityId: string | null;
  message: string;
  queue: string;
}

export interface AutomationRun {
  id: string;
  seriesId: string;
  startedAt: string;
  trigger: string;
  outcome: 'RUNNING' | 'SUCCEEDED' | 'FAILED';
  producedVideoId: string | null;
  note: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  level: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  createdAt: string;
  read: boolean;
}

export interface ActivityEvent {
  id: string;
  at: string;
  kind: string;
  message: string;
}

export interface QueueStat {
  name: string;
  pending: number;
  consumers: number;
  concurrency: number;
}

export interface PublishedPostMetric {
  id: string;
  title: string;
  platform: Platform;
  externalPostId: string;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
  watchTimeMinutes: number;
}

export interface AnalyticsSnapshot {
  videoPerformance: { label: string; renders: number; publishes: number }[];
  expenditureByProvider: { providerName: string; amountUsd: number }[];
  audienceGrowth: { platform: Platform; followers: number; delta: number }[];
  publishedPosts: PublishedPostMetric[];
  totalViews: number;
  totalWatchTimeMinutes: number;
  publishSuccessRate: number;
}

export interface SystemSettings {
  apiMode: 'mock';
  encryptionKeyVersion: string;
  renderWorkerConcurrency: number;
  aiBillingMode: 'HYBRID' | 'BYOK_ONLY';
  videoRenderer: 'FFMPEG';
  storageBucket: string;
}

export interface Database {
  user: User;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  providers: Provider[];
  credentials: Credential[];
  models: ProviderModel[];
  taskMappings: TaskMapping[];
  series: Series[];
  topics: Topic[];
  scripts: Script[];
  assets: MediaAsset[];
  videos: VideoProject[];
  socialAccounts: SocialAccount[];
  publishingJobs: PublishingJob[];
  transactions: CreditTransaction[];
  managedBalanceUsd: number;
  jobs: Job[];
  automationRuns: AutomationRun[];
  notifications: Notification[];
  activity: ActivityEvent[];
  queues: QueueStat[];
  analytics: AnalyticsSnapshot;
  settings: SystemSettings;
}

export const TASK_LABELS: Record<TaskType, string> = {
  TOPIC_IDEATION: 'Topic ideation',
  SCRIPT_GENERATION: 'Script generation',
  IMAGE_GENERATION: 'Image generation',
  VIDEO_GENERATION: 'AI video clips',
  VOICE_GENERATION: 'Voice narration',
  SPEECH_TO_TEXT: 'Speech recognition',
  MUSIC_GENERATION: 'Background music',
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  YOUTUBE: 'YouTube',
  FACEBOOK: 'Facebook',
  INSTAGRAM: 'Instagram',
};

export const APPROVAL_MODE_LABELS: Record<ApprovalMode, string> = {
  FULLY_CONTROLLED: 'Fully controlled (manual script / video / publishing)',
  AI_WITH_REVIEW: 'AI production, manual video review',
  REVIEW_BEFORE_PUBLISH: 'Automatic production, review before publishing',
  FULLY_AUTOMATED: 'Fully automated',
};

/** The 16 named image styles from the Series Studio reference screen. */
export const VISUAL_STYLES = [
  'Cinematic',
  'Clay',
  'Comic book',
  'Crayon',
  'Fantasy art',
  'Film noir',
  'Golden age',
  'Golden hour',
  'Illustration',
  'Layered paper',
  'Lego',
  'Line art',
  'Neon noir',
  'Paper cutout',
  'Pencil sketch',
  'Realistic',
] as const;

export const LANGUAGES = ['English', 'Spanish', 'German', 'French', 'Hindi', 'Portuguese', 'Japanese'] as const;

export const TONES = ['Authoritative', 'Conversational', 'Energetic', 'Calm', 'Playful', 'Documentary'] as const;


