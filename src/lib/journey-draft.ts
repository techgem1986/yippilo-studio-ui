import { JOURNEY_DEFAULT_PUBLISH_TIME } from '@/data/journey-catalog';

/**
 * Journey draft persistence.
 *
 * The wizard keeps an in-progress draft per account in `sessionStorage`, so hopping to another
 * screen from the accounts step (or refreshing the tab) does not throw away the choices already
 * made. Everything the creator picks is persisted server-side when the series/automation is
 * created.
 */
const DRAFT_KEY = 'yippilo-studio-ui.journey-drafts';
const RUN_KEY = 'yippilo-studio-ui.journey-run.';

export interface SavedJourneyRun {
  seriesId: string;
  configId: string;
  seriesName: string;
  destinations: string[];
}

export function readJourneyRun(accountKey: string): SavedJourneyRun | null {
  const raw = sessionStorage.getItem(RUN_KEY + accountKey);
  if (!raw) return null;
  const value: unknown = JSON.parse(raw);
  if (
    typeof value !== 'object' || value === null ||
    !('seriesId' in value) || typeof value.seriesId !== 'string' ||
    !('configId' in value) || typeof value.configId !== 'string' ||
    !('seriesName' in value) || typeof value.seriesName !== 'string' ||
    !('destinations' in value) || !Array.isArray(value.destinations) ||
    !value.destinations.every((destination: unknown) => typeof destination === 'string')
  ) {
    throw new Error('The saved run information is invalid.');
  }
  return {
    seriesId: value.seriesId,
    configId: value.configId,
    seriesName: value.seriesName,
    destinations: value.destinations,
  };
}

export function writeJourneyRun(accountKey: string, run: SavedJourneyRun): void {
  sessionStorage.setItem(RUN_KEY + accountKey, JSON.stringify(run));
}

export function clearJourneyRun(accountKey: string): void {
  sessionStorage.removeItem(RUN_KEY + accountKey);
}

export type JourneyStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type JourneyMode = 'SERIES' | 'ONCE';

export interface JourneyState {
  nicheId: string;
  languageCode: string;
  voiceId: string;
  musicTrackIds: string[];
  customMusicNames: string[];
  artStyleId: string;
  captionStyleId: string;
  glitchEffect: boolean;
  animatedHook: boolean;
  accountIds: string[];
  seriesName: string;
  durationId: string;
  frequency: 'DAILY' | 'WEEKLY';
  daysOfWeek: number[];
  publishTime: string;
  mode: JourneyMode;
  /** Step 9: optional brand identity (welcome frame, brand-name watermark, closing frame). */
  brandingEnabled: boolean;
  brandName: string;
  brandLogoAssetId: string;
  /** Open with the two-second welcome frame; false (default) renders story-first. */
  brandIntroEnabled: boolean;
  brandLogoName: string;
}

export const EMPTY_JOURNEY_STATE: JourneyState = {
  nicheId: '',
  languageCode: 'en',
  voiceId: 'adam',
  musicTrackIds: [],
  customMusicNames: [],
  artStyleId: 'comic',
  captionStyleId: 'bold-stroke',
  glitchEffect: false,
  animatedHook: false,
  accountIds: [],
  seriesName: '',
  durationId: '30-40',
  frequency: 'DAILY',
  daysOfWeek: [1, 3, 5],
  publishTime: JOURNEY_DEFAULT_PUBLISH_TIME,
  mode: 'SERIES',
  brandingEnabled: false,
  brandName: '',
  brandLogoAssetId: '',
  brandIntroEnabled: false,
  brandLogoName: '',
};

interface JourneyDraft {
  step: JourneyStep;
  state: JourneyState;
}

function readMap<T>(storage: Storage, key: string): Record<string, T> {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeMap<T>(storage: Storage, key: string, map: Record<string, T>) {
  try {
    storage.setItem(key, JSON.stringify(map));
  } catch {
    /* storage unavailable or full — the draft simply is not persisted */
  }
}

/** Merges a stored draft over the empty state so older drafts never lose newer fields. */
export function normaliseJourneyState(stored: Partial<JourneyState> | undefined): JourneyState {
  return { ...EMPTY_JOURNEY_STATE, ...(stored ?? {}) };
}

export function readJourneyDraft(accountKey: string): JourneyDraft | null {
  if (!accountKey) return null;
  const draft = readMap<JourneyDraft>(sessionStorage, DRAFT_KEY)[accountKey];
  if (!draft) return null;
  const step = Math.min(9, Math.max(1, Math.round(draft.step || 1))) as JourneyStep;
  return { step, state: normaliseJourneyState(draft.state) };
}

export function writeJourneyDraft(accountKey: string, draft: JourneyDraft): void {
  if (!accountKey) return;
  const all = readMap<JourneyDraft>(sessionStorage, DRAFT_KEY);
  all[accountKey] = draft;
  writeMap(sessionStorage, DRAFT_KEY, all);
}

export function clearJourneyDraft(accountKey: string): void {
  if (!accountKey) return;
  const all = readMap<JourneyDraft>(sessionStorage, DRAFT_KEY);
  delete all[accountKey];
  writeMap(sessionStorage, DRAFT_KEY, all);
}
