import { describe, expect, it } from 'vitest';
import { qualityHoldMessage, summarizeQualityReport } from './quality-report';

const CHECKS = [
  'TIMELINE',
  'CAPTION_TIMING',
  'CAPTION_TEXT',
  'VISUAL_PACING',
  'IMAGE_ORIENTATION',
  'AUDIO_NARRATION',
  'CAPTION_WINDOWS',
  'RENDER_OUTPUT',
];

describe('summarising a stored render quality report', () => {
  it('approves a complete report that passed', () => {
    const summary = summarizeQualityReport({
      publishable: true,
      checkVersion: '2',
      status: 'PASS',
      checks: CHECKS,
      findings: [],
    });

    expect(summary.state).toBe('APPROVED');
    expect(summary.reasons).toEqual([]);
    expect(summary.headline).toContain('passed');
  });

  it('holds a render with a blocking finding and names what failed', () => {
    const summary = summarizeQualityReport({
      publishable: false,
      checkVersion: '2',
      status: 'FAIL',
      checks: CHECKS,
      findings: [
        {
          code: 'CAPTION_OVERLAP',
          status: 'FAIL',
          blocking: true,
          detail: '2 caption cue(s) start while the previous cue is still on screen',
        },
      ],
    });

    expect(summary.state).toBe('HELD');
    expect(summary.headline).toContain('not published automatically');
    expect(summary.reasons[0]).toContain('two captions would show at the same time');
  });

  it('treats an incomplete or unreadable report as unknown rather than approved', () => {
    const incomplete = summarizeQualityReport({
      publishable: true,
      checkVersion: '2',
      checks: ['TIMELINE', 'CAPTION_TEXT'],
      findings: [],
    });
    expect(incomplete.state).toBe('UNKNOWN');
    expect(incomplete.headline).toContain('not been approved');

    const unreadable = summarizeQualityReport({ findings: [] });
    expect(unreadable.state).toBe('UNKNOWN');
  });

  it('reports a missing report and never claims a pass for it', () => {
    expect(summarizeQualityReport(null).state).toBe('NONE');
    expect(summarizeQualityReport(undefined).state).toBe('NONE');
  });
});

describe('creator wording for a run held by the quality gate', () => {
  it('translates a gate hold note into an actionable message', () => {
    const message = qualityHoldMessage(
      'VIDEO_APPROVAL',
      'Quality gate held the video for review (RENDER_QUALITY_BLOCKED): the quality gate blocked this render: CAPTION_OVERLAP',
    );

    expect(message).toContain('Nothing was published');
    expect(message).toContain('render again');
  });

  it('leaves every other note to the caller', () => {
    expect(qualityHoldMessage('VIDEO_APPROVAL', 'Awaiting manual video approval')).toBeNull();
    expect(
      qualityHoldMessage(
        'PUBLISHING',
        'Quality gate held the video for review (RENDER_QUALITY_BLOCKED): x',
      ),
    ).toBeNull();
    expect(qualityHoldMessage('VIDEO_APPROVAL', null)).toBeNull();
  });
});
