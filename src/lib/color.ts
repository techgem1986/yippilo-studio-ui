/** Minimal colour maths for readable monograms/accents (WCAG relative luminance). */

export function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  let value = match[1];
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const WHITE: [number, number, number] = [255, 255, 255];
const INK: [number, number, number] = [11, 18, 32];

function darken([r, g, b]: [number, number, number], amount: number): [number, number, number] {
  return [r, g, b].map((c) => Math.round(c * (1 - amount))) as [number, number, number];
}

/**
 * Picks a background/foreground pair for a coloured tile (provider or platform monogram) so the
 * initials clear WCAG AA (4.5:1). Light accents get dark ink; accents that are neither dark
 * enough for white nor light enough for ink are darkened until white passes.
 */
export function readableMonogram(accent: string): { background: string; foreground: string } {
  const rgb = hexToRgb(accent);
  if (!rgb) return { background: accent, foreground: '#ffffff' };
  if (contrastRatio(WHITE, rgb) >= 4.5) return { background: accent, foreground: '#ffffff' };
  if (contrastRatio(INK, rgb) >= 4.5) return { background: accent, foreground: '#0b1220' };
  let shade = darken(rgb, 0.25);
  while (contrastRatio(WHITE, shade) < 4.5) shade = darken(shade, 0.1);
  return { background: `rgb(${shade.join(', ')})`, foreground: '#ffffff' };
}
