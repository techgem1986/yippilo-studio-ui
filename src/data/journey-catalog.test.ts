import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LOCAL_JOURNEY_OPTIONS, captionStyleSample } from './journey-catalog';

const SRC_DIR = dirname(fileURLToPath(import.meta.url));

describe('journey catalogue', () => {
  it('offers the studio currency of niches and caption styles', () => {
    expect(LOCAL_JOURNEY_OPTIONS.niches.map((niche) => niche.name)).toEqual([
      'Scary stories',
      'History',
      'Greek Mythology',
      'Historical Figures',
      'True Crime',
      'Stoic Motivation',
      'Good morals',
      'Children stories',
      'School gossip',
      'Act of kindness',
      'Biblical stories',
      'Anime stories',
      'Heists',
    ]);
    expect(LOCAL_JOURNEY_OPTIONS.captionStyles.map((style) => style.name)).toEqual([
      'Bold Stroke',
      'Red Highlight',
      'Sleek',
      'Karaoke',
      'Majestic',
      'Beast',
      'Classic',
      'Minimal',
      'Shadow Pop',
      'Elegant',
      'Pixel',
      'Clarity',
    ]);
    // Every niche carries the tone and audience a series needs.
    for (const niche of LOCAL_JOURNEY_OPTIONS.niches) {
      expect(niche.tone, niche.id).not.toBe('');
      expect(niche.audience, niche.id).not.toBe('');
    }
  });
});

describe('captionStyleSample', () => {
  it('previews every caption style with its own word and look', () => {
    for (const style of LOCAL_JOURNEY_OPTIONS.captionStyles) {
      const sample = captionStyleSample(style.id);
      expect(sample.text, style.id).not.toBe('');
      expect(sample.fontWeight, style.id).toBeGreaterThanOrEqual(300);
      expect(sample.color, style.id).toMatch(/^#[0-9a-f]{6}$/);
    }
    // The looks the renderer distinguishes must not collapse into one preview.
    expect(captionStyleSample('karaoke').background).toContain('rgba(109, 14, 241');
    expect(captionStyleSample('red-highlight').color).toBe('#ff3b30');
    expect(captionStyleSample('pixel').webkitTextStroke).toBeTruthy();
    expect(captionStyleSample('clarity').textTransform).toBe('lowercase');
  });

  it('falls back to a plain sample for a style this build does not know', () => {
    const fallback = captionStyleSample('server-only-style');
    expect(fallback.text).toBe('Sample');
    expect(fallback.color).toBe('#ffffff');
    expect(captionStyleSample('another-unknown-style')).toEqual(fallback);
  });
});

describe('caption preview fonts', () => {
  it('bundles the typeface every caption preview is named for', () => {
    const css = readFileSync(resolve(SRC_DIR, '../styles.css'), 'utf8');
    const bundled = new Map<string, string>();
    for (const block of css.match(/@font-face\s*\{[^}]*\}/g) ?? []) {
      const family = /font-family:\s*'([^']+)'/.exec(block)?.[1];
      const file = /url\('([^']+)'\)/.exec(block)?.[1];
      if (family && file) bundled.set(family, file);
    }
    // Every caption card leads with a bundled face — the same one the renderer burns in.
    for (const style of LOCAL_JOURNEY_OPTIONS.captionStyles) {
      const face = captionStyleSample(style.id).fontFamily.split(',')[0].replaceAll("'", '').trim();
      const file = bundled.get(face);
      expect(file, `${style.id} previews in ${face}, which has no @font-face`).toBeDefined();
      expect(existsSync(resolve(SRC_DIR, '../../public', file!.replace(/^\//, ''))), file).toBe(true);
    }
  });
});