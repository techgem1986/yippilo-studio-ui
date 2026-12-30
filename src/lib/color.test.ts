import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToRgb, readableMonogram } from './color';

const WHITE: [number, number, number] = [255, 255, 255];
const INK: [number, number, number] = [11, 18, 32];

describe('readableMonogram', () => {
  const accents = ['#4285F4', '#6366f1', '#f59e0b', '#22c55e', '#06b6d4', '#a855f7', '#94a3b8', '#ff4d4d', '#3b82f6', '#e1306c'];

  it('picks a background/foreground pair with at least 4.5:1 contrast (A11Y-010)', () => {
    for (const accent of accents) {
      const { background, foreground } = readableMonogram(accent);
      const bg = hexToRgb(background.startsWith('#') ? background : accent) ?? hexToRgb(accent)!;
      const rgbBg = background.startsWith('rgb') ? (background.match(/\d+/g)!.map(Number) as [number, number, number]) : bg;
      const fg = foreground === '#ffffff' ? WHITE : INK;
      expect(contrastRatio(fg, rgbBg), accent).toBeGreaterThanOrEqual(4.5);
    }
  });
});
