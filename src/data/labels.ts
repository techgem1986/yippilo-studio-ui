import type { Capability } from './types';

/** Provider capability enum → creator wording. */
export const CAPABILITY_LABELS: Record<Capability, string> = {
  TEXT: 'Text',
  IMAGE: 'Images',
  VIDEO: 'Video clips',
  SPEECH: 'Speech synthesis',
  TRANSCRIBE: 'Speech recognition',
  MUSIC: 'Music',
  VISION: 'Vision / OCR',
};

export const HEALTH_LABELS: Record<string, string> = {
  HEALTHY: 'Healthy',
  DEGRADED: 'Slow',
  DOWN: 'Not responding',
  UNKNOWN: 'Not checked yet',
};

export const VALIDATION_LABELS: Record<string, string> = {
  VALID: 'Key works',
  INVALID: 'Key rejected',
  UNVALIDATED: 'Not checked yet',
};

export const VALIDATION_TONE: Record<string, 'success' | 'danger' | 'neutral'> = {
  VALID: 'success',
  INVALID: 'danger',
  UNVALIDATED: 'neutral',
};

/**
 * Task / capability enum → creator words (COPY-005). Every screen that shows a task name from the
 * API reads it through this map so no `UPPER_SNAKE` identifier ever reaches the screen.
 */
const TASK_TYPE_LABELS: Record<string, string> = {
  TOPIC_IDEATION: 'Write topic ideas',
  SCRIPT_GENERATION: 'Write the script',
  IMAGE_GENERATION: 'Generate images',
  VIDEO_GENERATION: 'Make video clips',
  VOICE_GENERATION: 'Narrate the script',
  SPEECH_TO_TEXT: 'Turn speech into text',
  MUSIC_GENERATION: 'Make background music',
  VISUAL_CHECK: 'Check text in images',
};

/** Looks a task identifier up regardless of case; unknown values are returned unchanged. */
export const taskTypeLabel = (key: string) => TASK_TYPE_LABELS[key.toUpperCase()] ?? key;

/**
 * Failure codes the backend stores on renders and publishing jobs, in creator words (COPY-005).
 * A raw `UPPER_SNAKE` code must never reach the screen.
 */
const FAILURE_LABELS: Record<string, string> = {
  FFMPEG_FAILED: 'The video could not be rendered. Retry the render; if it fails again, use fewer effects or a simpler caption style.',
  RENDER_OUT_OF_MEMORY: 'The renderer ran out of memory. Try the 720p size or fewer caption lines, then retry.',
  RENDER_USER_ERROR: 'A render input could not be prepared. Check the scene media and the brand logo, then retry.',
  RENDER_UNEXPECTED: 'The render stopped unexpectedly. Retry the render.',
  RENDER_NOT_READY: 'The video has not finished rendering yet.',
  RENDER_QUEUE_UNAVAILABLE: 'The render queue is unavailable right now. Try again in a moment.',
  JOB_ABANDONED: 'The job stopped before it finished. Retry it.',
  MEDIA_NOT_PUBLICLY_REACHABLE: 'The platform could not fetch the video. Check the media delivery setting, then retry.',
  MEDIA_NOT_FETCHABLE: 'The finished video could not be read from storage. Retry the publish.',
  MEDIA_URL_EXPIRED: 'The private video link expired before the upload started. Retry the publish.',
  PUBLISHER_AUTH_FAILED: 'The social account needs to be reconnected before publishing.',
  PUBLISHER_RATE_LIMITED: 'The platform rate-limited the upload. Try again later.',
  PUBLISHER_INVALID_REQUEST: 'The platform rejected this upload. Check the caption and the video duration.',
  PUBLISHER_UNAVAILABLE: 'The platform is unavailable right now. Retry in a moment.',
  PROVIDER_CONTENT_FILTERED: "An image model's safety filter blocked this scene description. Reword the scene prompt and generate again.",
  INSTAGRAM_CONTAINER_TIMEOUT: 'Instagram did not finish processing the video in time. Retry the publish.',
  YOUTUBE_VIDEO_ID_MISSING: 'YouTube accepted the upload but did not confirm the video. Retry the publish.',
  FACEBOOK_POST_ID_MISSING: 'Facebook accepted the upload but did not confirm the post. Retry the publish.',
  VIDEO_NOT_RENDERED: 'The video has no finished render yet.',
};

const GENERIC_FAILURE = 'That step did not finish. Retry it; if it happens again, the job details carry the support code.';

/**
 * Turns a stored failure string (`"CODE: detail"` or a plain sentence) into a sentence a creator
 * can act on. Known codes get their own wording; an unknown code falls back to its detail when that
 * detail already reads like a sentence, otherwise to a generic message.
 */
export function failureReasonLabel(reason: string | null | undefined): string | null {
  if (reason == null) return null;
  const trimmed = reason.trim();
  if (!trimmed) return null;
  const match = /^([A-Z][A-Z0-9_]{2,})(?::\s*([\s\S]*))?$/.exec(trimmed);
  if (!match) return trimmed;
  const known = FAILURE_LABELS[match[1]];
  if (known) {
    const platformReason = /Meta says: [\s\S]*$/.exec(match[2] ?? '')?.[0];
    if (!platformReason) return known;
    // Meta's own reason replaces the guess about what was wrong with the upload.
    return `${match[1] === 'PUBLISHER_INVALID_REQUEST' ? 'The platform rejected this upload.' : known} ${platformReason}`;
  }
  const detail = (match[2] ?? '').trim();
  const readsLikeSentences = /^[A-Z][a-z]/.test(detail) && !/[{}[\]]|0x[0-9a-f]/i.test(detail);
  return readsLikeSentences && detail.length <= 160 ? detail : GENERIC_FAILURE;
}

