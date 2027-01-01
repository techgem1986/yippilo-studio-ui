import { afterEach, describe, expect, it } from 'vitest';
import {
  EMPTY_JOURNEY_STATE,
  clearJourneyDraft,
  clearJourneyRun,
  normaliseJourneyState,
  readJourneyDraft,
  readJourneyRun,
  writeJourneyDraft,
  writeJourneyRun,
} from './journey-draft';

afterEach(() => {
  sessionStorage.clear();
});

describe('journey drafts', () => {
  it('persists and clears run recovery information per account', () => {
    const run = { seriesId: 'series-1', configId: 'config-1', seriesName: 'Video', destinations: ['YOUTUBE'] };
    writeJourneyRun('user-1', run);
    expect(readJourneyRun('user-1')).toEqual(run);
    expect(readJourneyRun('user-2')).toBeNull();
    clearJourneyRun('user-1');
    expect(readJourneyRun('user-1')).toBeNull();
  });

  it('reports corrupt run recovery information', () => {
    sessionStorage.setItem('yippilo-studio-ui.journey-run.user-1', '{"configId":1}');
    expect(() => readJourneyRun('user-1')).toThrow('saved run information is invalid');
  });

  it('keeps an in-progress draft per account and clears it on completion', () => {
    writeJourneyDraft('user-1', { step: 5, state: { ...EMPTY_JOURNEY_STATE, nicheId: 'history', musicTrackIds: ['creepy-melody'] } });
    writeJourneyDraft('user-2', { step: 2, state: { ...EMPTY_JOURNEY_STATE, nicheId: 'true-crime' } });

    expect(readJourneyDraft('user-1')).toMatchObject({ step: 5, state: { nicheId: 'history', musicTrackIds: ['creepy-melody'] } });
    expect(readJourneyDraft('user-2')?.step).toBe(2);
    expect(readJourneyDraft('user-3')).toBeNull();

    clearJourneyDraft('user-1');
    expect(readJourneyDraft('user-1')).toBeNull();
    expect(readJourneyDraft('user-2')?.state.nicheId).toBe('true-crime');
  });

  it('clamps an out-of-range step and fills fields missing from an older draft', () => {
    writeJourneyDraft('user-1', { step: 99, state: { nicheId: 'history' } } as never);
    expect(readJourneyDraft('user-1')).toMatchObject({
      step: 9,
      state: { nicheId: 'history', languageCode: 'en', voiceId: 'adam', publishTime: '12:00', mode: 'SERIES' },
    });
    expect(normaliseJourneyState(undefined)).toEqual(EMPTY_JOURNEY_STATE);
  });
});
