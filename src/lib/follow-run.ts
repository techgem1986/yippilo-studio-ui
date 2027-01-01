import type { AutomationRunDto } from '@/api/contracts';

/** How often the wizard asks the studio how a one-time run is doing. */
export const RUN_POLL_INTERVAL_MS = 3000;

/**
 * How long the wizard follows a run before it hands over to the run history. The server's render
 * timeout is ten minutes, so a run that is still going after fifteen is not coming back cleanly;
 * the run keeps running server-side either way.
 */
export const RUN_POLL_BUDGET_MS = 15 * 60 * 1000;

/** Consecutive poll failures tolerated before the wizard stops following the run. */
const MAX_POLL_FAILURES = 3;

/** The default line while a run is in flight and its stage has no wording of its own. */
export const RUN_PROGRESS_FALLBACK = 'Generating and publishing your video…';

/** Stage → creator wording (COPY-005), so the wizard says what the run is doing right now. */
const RUN_STAGE_PROGRESS: Record<string, string> = {
  TOPIC_GENERATION: 'Writing a topic idea…',
  SCRIPT_GENERATION: 'Writing the script…',
  SCRIPT_APPROVAL: 'Finishing the script…',
  MEDIA_GENERATION: 'Generating the scene images…',
  VIDEO_APPROVAL: 'Finishing the video…',
  RENDERING: 'Rendering the video…',
  PUBLISHING: 'Publishing to your accounts…',
  COMPLETED: 'Finishing up…',
};

/** What the wizard shows while the run sits at {@code stage}. */
export function runStageProgress(stage: string | null | undefined): string {
  return (stage && RUN_STAGE_PROGRESS[stage]) || RUN_PROGRESS_FALLBACK;
}

export function runSummary(run: AutomationRunDto): { title: string; detail: string } {
  if (run.outcome === 'FAILED') {
    return {
      title: 'The run stopped',
      detail: 'Check the reason below and the Video Library for any generated video or publishing status.',
    };
  }
  if (run.stage === 'SCRIPT_APPROVAL' || run.stage === 'VIDEO_APPROVAL') {
    return {
      title: 'The run needs review',
      detail: 'The run stopped for review. Check its reason and the Video Library before publishing.',
    };
  }
  if (run.outcome === 'RUNNING') {
    return {
      title: 'Your video is being prepared',
      detail: 'The run is still in progress. Publishing status will appear in the Video Library.',
    };
  }
  return {
    title: 'Video processing completed',
    detail: 'Check the Video Library for each account’s publishing status. A scheduled upload is not yet a published video.',
  };
}

export interface FollowRunOptions {
  intervalMs?: number;
  budgetMs?: number;
}

/**
 * Follows a run started by `POST /api/v1/automation/{id}/run` until it leaves RUNNING. The run
 * executes in the background, so the wizard polls the run record instead of holding one HTTP
 * request open for minutes — a proxy answers 504 long before a video finishes rendering, which
 * showed the creator an error for a run that was still going and invited a duplicate retry.
 *
 * @param run the RUNNING run the trigger returned
 * @param fetchRun reads one run's current state
 * @param onProgress called with the creator-facing line for the stage the run is at
 * @returns the last state read: a finished run, or the RUNNING run when the budget ran out
 */
export async function followRun(
  run: AutomationRunDto,
  fetchRun: (runId: string) => Promise<AutomationRunDto>,
  onProgress: (message: string) => void,
  options: FollowRunOptions = {},
): Promise<AutomationRunDto> {
  const intervalMs = options.intervalMs ?? RUN_POLL_INTERVAL_MS;
  const budgetMs = options.budgetMs ?? RUN_POLL_BUDGET_MS;
  const deadline = Date.now() + budgetMs;
  let current = run;
  let failures = 0;
  onProgress(runStageProgress(current.stage));
  while (current.outcome === 'RUNNING' && Date.now() < deadline) {
    await sleep(intervalMs);
    if (Date.now() >= deadline) break;
    try {
      current = await fetchRun(current.id);
      failures = 0;
    } catch (error) {
      failures += 1;
      if (failures >= MAX_POLL_FAILURES) throw error;
      continue;
    }
    if (current.outcome === 'RUNNING') onProgress(runStageProgress(current.stage));
  }
  return current;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
