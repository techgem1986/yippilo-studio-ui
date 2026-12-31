import { describe, expect, it } from 'vitest';
import { failureReasonLabel } from './labels';

describe('failureReasonLabel (COPY-005: no raw codes on screen)', () => {
  it('turns a known backend code into a creator sentence', () => {
    const text = failureReasonLabel(
      'FFMPEG_FAILED: FFmpeg render failed (exit 8): [AVFilterGraph @ 0xaaab1700b8b0] No such filter',
    );
    expect(text).toBe(
      'The video could not be rendered. Retry the render; if it fails again, use fewer effects or a simpler caption style.',
    );
    expect(text).not.toContain('FFMPEG_FAILED');
    expect(text).not.toMatch(/[A-Z]{3,}_[A-Z]/);
  });

  it('keeps a readable detail for an unknown code but never the code itself', () => {
    expect(failureReasonLabel('INSTAGRAM_CONTAINER_POLL_FAILED: The container was never ready.')).toBe(
      'The container was never ready.',
    );
    expect(failureReasonLabel('UNKNOWN_RENDER_CODE: [AVFilterGraph @ 0x1] boom')).not.toContain('UNKNOWN_RENDER_CODE');
  });

  it('passes an already human sentence through and ignores empty values', () => {
    expect(failureReasonLabel('Token expired; reconnect the account.')).toBe(
      'Token expired; reconnect the account.',
    );
    expect(failureReasonLabel('')).toBeNull();
    expect(failureReasonLabel(null)).toBeNull();
  });
});
