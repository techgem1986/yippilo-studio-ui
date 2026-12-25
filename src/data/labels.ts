import type { Capability, HealthStatus, Platform, PublishingStatus, ValidationStatus } from './types';

export const CAPABILITY_LABELS: Record<Capability, string> = {
  TEXT: 'Text',
  IMAGE: 'Images',
  VIDEO: 'Video clips',
  SPEECH: 'Speech synthesis',
  TRANSCRIBE: 'Speech recognition',
  MUSIC: 'Music',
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

export const LEDGER_LABELS: Record<string, string> = {
  BYOK: 'BYOK ledger (estimated)',
  MANAGED: 'Platform credit ledger',
};

export const TRANSACTION_TONE: Record<string, 'success' | 'danger' | 'warning' | 'primary' | 'violet' | 'neutral'> = {
  RESERVE: 'warning',
  DEBIT: 'danger',
  RELEASE: 'neutral',
  REFUND: 'success',
  TOPUP: 'primary',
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

/** Platform accent dot used in lists, calendar dots and the dashboard mini calendar. */
export const PLATFORM_DOT: Record<Platform, string> = {
  YOUTUBE: 'bg-[#ff4d4d]',
  FACEBOOK: 'bg-[#3b82f6]',
  INSTAGRAM: 'bg-[#e1306c]',
};

/** Indexed by `series.schedule.daysOfWeek` (0 = Sunday). */
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
