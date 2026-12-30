import type {
  ApprovalMode,
  ApprovalStatus,
  Capability,
  HealthStatus,
  JobStatus,
  Notification,
  Platform,
  ProductionStatus,
  PublishingStatus,
  Script,
  Topic,
  ValidationStatus,
} from './types';

export const CAPABILITY_LABELS: Record<Capability, string> = {
  TEXT: 'Text',
  IMAGE: 'Images',
  VIDEO: 'Video clips',
  SPEECH: 'Speech synthesis',
  TRANSCRIBE: 'Speech recognition',
  MUSIC: 'Music',
};

export const HEALTH_LABELS: Record<HealthStatus, string> = {
  HEALTHY: 'Healthy',
  DEGRADED: 'Slow',
  DOWN: 'Not responding',
  UNKNOWN: 'Not checked yet',
};

export const VALIDATION_LABELS: Record<ValidationStatus, string> = {
  VALID: 'Key works',
  INVALID: 'Key rejected',
  UNVALIDATED: 'Not checked yet',
};

export const PRODUCTION_STATUS_LABELS: Record<ProductionStatus, string> = {
  DRAFT: 'Draft',
  GENERATING: 'Generating',
  RENDER_QUEUED: 'Queued to render',
  RENDERING: 'Rendering',
  READY: 'Ready',
  FAILED: 'Failed',
};

export const PUBLISHING_STATUS_LABELS: Record<PublishingStatus, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  APPROVAL_REQUIRED: 'Waiting for approval',
  PUBLISHING: 'Publishing',
  PUBLISHED: 'Published',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
};

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  PENDING: 'Waiting for approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  NOT_REQUIRED: 'No approval needed',
};

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  QUEUED: 'Waiting',
  RUNNING: 'Running',
  SUCCEEDED: 'Done',
  FAILED: 'Failed',
};

export const TOPIC_STATUS_LABELS: Record<Topic['status'], string> = {
  IDEA: 'Idea',
  SELECTED: 'Selected',
  USED: 'Used',
};

export const SCRIPT_STATUS_LABELS: Record<Script['status'], string> = {
  DRAFT: 'Draft',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export const AUTHORIZATION_STATUS_LABELS: Record<string, string> = {
  CONNECTED: 'Connected',
  EXPIRED: 'Expired — reconnect',
  PENDING: 'Waiting for consent',
};

export const NOTIFICATION_LEVEL_LABELS: Record<Notification['level'], string> = {
  INFO: 'Info',
  SUCCESS: 'Success',
  WARNING: 'Warning',
  ERROR: 'Error',
};

export const APPROVAL_MODE_LABELS: Record<ApprovalMode, string> = {
  FULLY_CONTROLLED: 'Fully controlled',
  AI_WITH_REVIEW: 'AI with review',
  REVIEW_BEFORE_PUBLISH: 'Review before publishing',
  FULLY_AUTOMATED: 'Fully automated',
};

/** Publishing job status → badge tone (§8.6). */
export const PUBLISHING_TONE: Record<PublishingStatus, 'success' | 'danger' | 'warning' | 'primary' | 'violet' | 'neutral'> = {
  DRAFT: 'neutral',
  SCHEDULED: 'primary',
  APPROVAL_REQUIRED: 'warning',
  PUBLISHING: 'violet',
  PUBLISHED: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
};

export const HEALTH_TONE: Record<HealthStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  HEALTHY: 'success',
  DEGRADED: 'warning',
  DOWN: 'danger',
  UNKNOWN: 'neutral',
};

export const VALIDATION_TONE: Record<ValidationStatus, 'success' | 'danger' | 'neutral'> = {
  VALID: 'success',
  INVALID: 'danger',
  UNVALIDATED: 'neutral',
};

export const PRODUCTION_TONE: Record<ProductionStatus, 'success' | 'danger' | 'warning' | 'primary' | 'violet' | 'neutral'> = {
  DRAFT: 'neutral',
  GENERATING: 'primary',
  RENDER_QUEUED: 'primary',
  RENDERING: 'primary',
  READY: 'success',
  FAILED: 'danger',
};

export const LEDGER_LABELS: Record<string, string> = {
  BYOK: 'Your own AI key (estimated)',
  MANAGED: 'Included credits',
};

export const LEDGER_LABEL: Record<string, string> = {
  BYOK: 'Your own key',
  MANAGED: 'Included credits',
};

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  RESERVE: 'Reserved',
  DEBIT: 'Charged',
  RELEASE: 'Released',
  REFUND: 'Refunded',
  TOPUP: 'Top-up',
};

export const TRANSACTION_TONE: Record<string, 'success' | 'danger' | 'warning' | 'primary' | 'violet' | 'neutral'> = {
  RESERVE: 'warning',
  DEBIT: 'danger',
  RELEASE: 'neutral',
  REFUND: 'success',
  TOPUP: 'primary',
};

/** Platform accent dot used in lists, calendar dots and the dashboard mini calendar. */
/** Platform display names live with the domain types and are re-exported here for convenience. */
export { PLATFORM_LABELS } from './types';

export const PLATFORM_DOT: Record<Platform, string> = {
  YOUTUBE: 'bg-[#ff4d4d]',
  FACEBOOK: 'bg-[#3b82f6]',
  INSTAGRAM: 'bg-[#e1306c]',
};

/** Indexed by `series.schedule.daysOfWeek` (0 = Sunday). */
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Audit-trail event kinds → creator words (never the raw enum). */
export const ACTIVITY_KIND_LABELS: Record<string, string> = {
  SECURITY: 'Account',
  PROVIDER: 'AI providers',
  SERIES: 'Series',
  CONTENT: 'Content',
  SCRIPT: 'Scripts',
  MEDIA: 'Media',
  VIDEO: 'Videos',
  RENDER: 'Rendering',
  SOCIAL: 'Social accounts',
  PUBLISH: 'Publishing',
  AUTOMATION: 'Automation',
};

export const activityKindLabel = (kind: string) => ACTIVITY_KIND_LABELS[kind] ?? 'Activity';

