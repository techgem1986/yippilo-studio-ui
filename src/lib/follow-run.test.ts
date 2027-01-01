import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AutomationRunDto } from '@/api/contracts';
import { RUN_PROGRESS_FALLBACK, followRun, runStageProgress, runSummary } from './follow-run';

function run(overrides: Partial<AutomationRunDto> = {}): AutomationRunDto {
  return {
    id: 'run-1',
    configId: 'cfg-1',
    seriesId: 'series-1',
    scheduledFor: '2026-12-30T10:00:00Z',
    startedAt: '2026-12-30T10:00:00Z',
    trigger: 'MANUAL',
    outcome: 'RUNNING',
    stage: 'TOPIC_GENERATION',
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('following a one-time run', () => {
  it('polls the run record until it leaves RUNNING and reports each stage', async () => {
    vi.useFakeTimers();
    const states = [
      run({ stage: 'SCRIPT_GENERATION' }),
      run({ stage: 'MEDIA_GENERATION' }),
      run({ stage: 'RENDERING' }),
      run({ stage: 'COMPLETED', outcome: 'SUCCEEDED' }),
    ];
    const fetchRun = vi.fn(() => Promise.resolve(states.shift() as AutomationRunDto));
    const progress: string[] = [];

    const pending = followRun(run(), fetchRun, (message) => progress.push(message), {
      intervalMs: 1000,
      budgetMs: 60_000,
    });
    await vi.advanceTimersByTimeAsync(10_000);

    await expect(pending).resolves.toMatchObject({ outcome: 'SUCCEEDED' });
    expect(fetchRun).toHaveBeenCalledTimes(4);
    expect(progress).toEqual([
      'Writing a topic idea…',
      'Writing the script…',
      'Generating the scene images…',
      'Rendering the video…',
    ]);
  });

  it('returns a finished run without polling at all', async () => {
    const fetchRun = vi.fn();
    const progress: string[] = [];

    const result = await followRun(run({ stage: 'COMPLETED', outcome: 'SUCCEEDED' }), fetchRun, (message) =>
      progress.push(message),
    );

    expect(result.outcome).toBe('SUCCEEDED');
    expect(fetchRun).not.toHaveBeenCalled();
    expect(progress).toEqual(['Finishing up…']);
  });

  it('hands back the running run once the follow budget runs out', async () => {
    vi.useFakeTimers();
    const fetchRun = vi.fn(() => Promise.resolve(run({ stage: 'RENDERING' })));

    const pending = followRun(run(), fetchRun, () => undefined, { intervalMs: 1000, budgetMs: 2500 });
    await vi.advanceTimersByTimeAsync(10_000);

    await expect(pending).resolves.toMatchObject({ outcome: 'RUNNING', stage: 'RENDERING' });
    expect(fetchRun.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('keeps following a run through a transient poll failure', async () => {
    vi.useFakeTimers();
    const fetchRun = vi
      .fn()
      .mockRejectedValueOnce(new Error('HTTP 504'))
      .mockRejectedValueOnce(new Error('HTTP 504'))
      .mockResolvedValue(run({ stage: 'COMPLETED', outcome: 'SUCCEEDED' }));

    const pending = followRun(run(), fetchRun, () => undefined, { intervalMs: 1000, budgetMs: 60_000 });
    await vi.advanceTimersByTimeAsync(10_000);

    await expect(pending).resolves.toMatchObject({ outcome: 'SUCCEEDED' });
    expect(fetchRun).toHaveBeenCalledTimes(3);
  });

  it('stops following after three consecutive poll failures', async () => {
    vi.useFakeTimers();
    const fetchRun = vi.fn(() => Promise.reject(new Error('HTTP 401')));

    const pending = followRun(run(), fetchRun, () => undefined, { intervalMs: 1000, budgetMs: 60_000 });
    const settled = expect(pending).rejects.toThrow('HTTP 401');
    await vi.advanceTimersByTimeAsync(10_000);

    await settled;
    expect(fetchRun).toHaveBeenCalledTimes(3);
  });

  it('names the stage in creator words and falls back for an unknown one', () => {
    expect(runStageProgress('PUBLISHING')).toBe('Publishing to your accounts…');
    expect(runStageProgress('SOMETHING_NEW')).toBe(RUN_PROGRESS_FALLBACK);
    expect(runStageProgress(null)).toBe(RUN_PROGRESS_FALLBACK);
  });

  it('distinguishes a running, held, failed and completed run without claiming publication', () => {
    expect(runSummary(run()).title).toBe('Your video is being prepared');
    expect(runSummary(run({ stage: 'VIDEO_APPROVAL', outcome: 'SUCCEEDED' })).title)
      .toBe('The run needs review');
    expect(runSummary(run({ stage: 'PUBLISHING', outcome: 'FAILED' })).detail)
      .toContain('Video Library');
    expect(runSummary(run({ stage: 'COMPLETED', outcome: 'SUCCEEDED' })).detail)
      .toContain('not yet a published video');
  });
});
