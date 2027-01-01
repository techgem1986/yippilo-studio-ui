import type { QualityReportDto } from '@/api/contracts';

/**
 * How the publish quality gate treats a render (REQ-VQ-09): only a report that is present, current,
 * complete and free of blocking findings approves a video for automatic publishing. Anything else is
 * a hold for review — never a pass.
 */
export type QualityState = 'APPROVED' | 'HELD' | 'UNKNOWN' | 'NONE';

export interface QualitySummary {
  state: QualityState;
  /** One creator-facing line: what the gate decided and what to do next. */
  headline: string;
  /** Readable reasons, one per blocking or review finding, in report order. */
  reasons: string[];
}

/** Creator wording for the blocking codes the render gate can produce. */
const CODE_COPY: Record<string, string> = {
  CAPTION_OVERLAP: 'two captions would show at the same time',
  CAPTION_NONMONOTONIC: 'the captions are out of order',
  CAPTION_EMPTY: 'a caption has no time on screen',
  CAPTION_TIMING_ESTIMATED: 'the captions are timed from an estimate, not from the voice',
  CAPTION_WORDS_MISSING: 'words spoken in the video are missing from the captions',
  CAPTION_ELLIPSIZED: 'a caption was cut short with an ellipsis',
  CAPTION_TIMING_REPAIRED: 'the caption timing had to be repaired before rendering',
  VISUAL_PACING: 'one picture stays on screen too long',
  IMAGE_ORIENTATION: 'a picture does not match the video shape',
  RENDER_DURATION_MISMATCH: 'the rendered video is not the length of the timeline',
  AUDIO_NARRATION_MISSING: 'the voiceover track is missing',
  AUDIO_LOUDNESS: 'the audio is outside the loudness target',
  TIMELINE_EMPTY: 'the video has no scenes',
};

const CHECK_COUNT = 8;

function asRecord(report: QualityReportDto | Record<string, unknown> | undefined): Record<string, unknown> {
  return report && typeof report === 'object' ? (report as Record<string, unknown>) : {};
}

/** Summarises a stored render quality report into one creator-facing decision. */
export function summarizeQualityReport(
  report: QualityReportDto | Record<string, unknown> | undefined | null,
): QualitySummary {
  const raw = asRecord(report ?? undefined);
  if (Object.keys(raw).length === 0) {
    return {
      state: 'NONE',
      headline: 'No quality report was stored for this render, so it has not been reviewed.',
      reasons: [],
    };
  }
  const findings = Array.isArray(raw.findings)
    ? (raw.findings as Array<Record<string, unknown>>)
    : [];
  const blocking = findings.filter((finding) => finding.blocking === true);
  const reasons = blocking
    .map((finding) => {
      const code = String(finding.code ?? '');
      const detail = typeof finding.detail === 'string' ? finding.detail : '';
      const copy = CODE_COPY[code];
      return copy ? (detail ? `${copy} (${detail})` : copy) : detail || code;
    })
    .filter((line) => line.length > 0);
  if (blocking.length > 0) {
    return {
      state: 'HELD',
      headline: 'This video was held for review, so it was not published automatically.',
      reasons,
    };
  }
  const checks = Array.isArray(raw.checks) ? (raw.checks as unknown[]) : [];
  if (checks.length > 0 && checks.length < CHECK_COUNT) {
    return {
      state: 'UNKNOWN',
      headline: 'The quality report is incomplete, so this video has not been approved for automatic publishing.',
      reasons,
    };
  }
  if (raw.publishable === true) {
    return {
      state: 'APPROVED',
      headline: 'The quality check passed for this render.',
      reasons,
    };
  }
  return {
    state: 'UNKNOWN',
    headline: 'The quality check did not finish for this render, so it has not been approved.',
    reasons,
  };
}

/**
 * Turns a stopped automation run's note into creator wording when the run was held by the quality
 * gate: the creator learns what failed and that nothing was published, instead of reading the raw
 * gate code. Returns null for any other note so the caller can show it unchanged.
 */
export function qualityHoldMessage(stage: string | null | undefined, note: string | null | undefined): string | null {
  if (!note || stage !== 'VIDEO_APPROVAL') return null;
  const match = /^Quality gate held the video for review \(([A-Z_]+)\):\s*(.*)$/.exec(note.trim());
  if (!match) return null;
  const [, code, detail] = match;
  const copy = CODE_COPY[code] ?? detail;
  return `Nothing was published: the quality check held this video for review — ${copy}. Fix it in the video editor and render again.`;
}
