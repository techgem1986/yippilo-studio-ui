/**
 * Shared vocabulary types for the creator-facing screens.
 *
 * API transport shapes live in `src/api/contracts.ts`; these narrower unions describe the values
 * the screens render directly (capability names, task names, publish destinations).
 */

export type Capability = 'TEXT' | 'IMAGE' | 'VIDEO' | 'SPEECH' | 'TRANSCRIBE' | 'MUSIC' | 'VISION';

export type TaskType =
  | 'TOPIC_IDEATION'
  | 'SCRIPT_GENERATION'
  | 'IMAGE_GENERATION'
  | 'VIDEO_GENERATION'
  | 'VOICE_GENERATION'
  | 'SPEECH_TO_TEXT'
  | 'MUSIC_GENERATION'
  | 'VISUAL_CHECK';

export type Platform = 'YOUTUBE' | 'FACEBOOK' | 'INSTAGRAM';

/** Task identifiers → plain-language wording for creator-facing usage breakdowns. */
export const TASK_LABELS: Record<TaskType, string> = {
  TOPIC_IDEATION: 'Writing topic ideas',
  SCRIPT_GENERATION: 'Writing the script',
  IMAGE_GENERATION: 'Making images',
  VIDEO_GENERATION: 'Making video clips',
  VOICE_GENERATION: 'Reading the voice-over',
  SPEECH_TO_TEXT: 'Turning speech into text',
  MUSIC_GENERATION: 'Making background music',
  VISUAL_CHECK: 'Checking text in images',
};
