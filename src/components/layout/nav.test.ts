import { describe, expect, it } from 'vitest';
import { NAV, PALETTE_ENTRIES, TITLES } from './nav';

describe('navigation labels', () => {
  const items = NAV.flatMap((section) => section.items);

  it('uses one name per route across the sidebar, topbar and command palette', () => {
    for (const item of items) {
      expect(TITLES[item.to]).toBe(item.label);
    }
    for (const entry of PALETTE_ENTRIES) {
      expect(entry.label).toBe(TITLES[entry.to]);
    }
  });

  it('keeps labels in sentence case', () => {
    for (const label of Object.values(TITLES)) {
      const [first, ...rest] = label.split(' ');
      expect(first[0]).toBe(first[0].toUpperCase());
      for (const word of rest) {
        if (word === '&') continue;
        expect(word).toBe(word.toLowerCase());
      }
    }
  });
});
