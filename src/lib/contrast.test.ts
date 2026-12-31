import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Minimal HSL → RGB and WCAG contrast helpers for the design-token regression test. */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255].map(Math.round) as [number, number, number];
}

function luminance(rgb: [number, number, number]): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function mix(fg: [number, number, number], bg: [number, number, number], amount: number): [number, number, number] {
  return fg.map((c, i) => Math.round(c * amount + bg[i] * (1 - amount))) as [number, number, number];
}

const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

function tokens(theme: 'dark' | 'light'): Record<string, [number, number, number]> {
  const block = theme === 'dark' ? css.split(":root,\n  [data-theme='dark'] {")[1].split('}')[0] : css.split("[data-theme='light'] {")[1].split('}')[0];
  const out: Record<string, [number, number, number]> = {};
  for (const [, name, h, s, l] of block.matchAll(/--([a-z0-9-]+):\s*(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/g)) {
    out[name] = hslToRgb(Number(h), Number(s), Number(l));
  }
  return out;
}

const WHITE: [number, number, number] = [255, 255, 255];

describe('design tokens (A11Y-009, A11Y-010)', () => {
  const light = tokens('light');
  const dark = tokens('dark');

  it('keeps light-theme text tokens at 4.5:1 on panel, panel-2 and their own 15% tint', () => {
    for (const name of ['success', 'warning', 'primary', 'danger', 'violet', 'muted']) {
      const colour = light[name];
      expect(colour, `missing light --${name}`).toBeDefined();
      expect(contrast(colour, light.panel), `light ${name} on panel`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour, light['panel-2']), `light ${name} on panel-2`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour, mix(colour, light.panel, 0.15)), `light ${name} on its tint`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps white legible on solid primary and violet buttons in both themes', () => {
    for (const [theme, set] of [
      ['light', light],
      ['dark', dark],
    ] as const) {
      expect(contrast(WHITE, set['primary-strong']), `${theme} white on primary`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(WHITE, set['violet-strong']), `${theme} white on violet`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps violet badge text at 4.5:1 on panel, panel-2 and its own 15% tint in both themes (A11Y-005)', () => {
    for (const [theme, set] of [
      ['light', light],
      ['dark', dark],
    ] as const) {
      const colour = set['violet-text'];
      expect(colour, `missing ${theme} --violet-text`).toBeDefined();
      expect(contrast(colour, set.panel), `${theme} violet-text on panel`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour, set['panel-2']), `${theme} violet-text on panel-2`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour, mix(colour, set.panel, 0.15)), `${theme} violet-text on its tint`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colour, mix(colour, set['panel-2'], 0.15)), `${theme} violet-text on panel-2 tint`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps disabled button labels at 3:1 in both themes (A11Y-004)', () => {
    for (const [theme, set] of [
      ['light', light],
      ['dark', dark],
    ] as const) {
      expect(contrast(set.muted, set['panel-2']), `${theme} disabled solid label`).toBeGreaterThanOrEqual(3);
      expect(contrast(set.muted, set.panel), `${theme} disabled ghost label`).toBeGreaterThanOrEqual(3);
    }
  });
});
