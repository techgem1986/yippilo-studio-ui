import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

const ROUTES = [
  '/',
  '/journey',
  '/series',
  '/videos',
  '/settings',
  '/settings?tab=social',
  '/settings?tab=account',
  '/guide',
  '/admin/usage',
  '/admin/providers',
  '/admin/settings',
  '/nope',
];

/** Acronyms and confirmation keywords that are allowed to stay in capitals. */
const ALLOWED_CAPS = new Set(['API', 'URL', 'USD', 'DELETE', 'TTL', 'ID', 'AI']);

/**
 * Cross-screen styling consistency: card padding, sentence-case copy and one font family
 * (consistent padding, consistent typography, no full-caps / underscore values).
 */
test.describe('styling consistency across screens', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  for (const route of ROUTES) {
    test(`${route} uses consistent card padding, copy and typography`, async ({ page }) => {
      await page.goto(route);
      await page.locator('main h1').first().waitFor();
      await page.waitForTimeout(600);
      const result = await page.evaluate(collectConsistency, [...ALLOWED_CAPS]);
      expect(result.flush, `${route} flush card content`).toEqual([]);
      expect(result.caps, `${route} full-caps text`).toEqual([]);
      expect(result.underscores, `${route} underscore identifiers`).toEqual([]);
      expect(result.uppercaseNodes, `${route} uppercase styling`).toEqual([]);
      expect(result.families.length, `${route} font families: ${result.families.join(' | ')}`).toBe(1);
    });
  }

  test('page headings and buttons share one type scale', async ({ page }) => {
    for (const route of ['/journey', '/series', '/videos', '/settings', '/guide', '/admin/usage', '/admin/providers', '/admin/settings']) {
      await page.goto(route);
      const style = await page.locator('main h1').first().evaluate((el) => {
        const cs = getComputedStyle(el);
        return { size: cs.fontSize, weight: cs.fontWeight };
      });
      expect(style.size, route).toBe('20px');
      expect(style.weight, route).toBe('600');
    }
    await page.goto('/series');
    const mismatched = await page.evaluate(() => {
      const body = getComputedStyle(document.body).fontFamily;
      return [...document.querySelectorAll<HTMLElement>('main button')]
        .filter((button) => getComputedStyle(button).fontFamily !== body)
        .map((button) => (button.textContent ?? '').trim().slice(0, 20));
    });
    expect(mismatched).toEqual([]);
  });
});

/** Runs in the browser: reports padding, copy and typography problems on the current screen. */
function collectConsistency(allowedList: string[]) {
  const main = document.querySelector('main') as HTMLElement;
  const allow = new Set(allowedList);

  // 1. No text, control or table cell within 8px of a card border.
  const flush: string[] = [];
  for (const panel of main.querySelectorAll<HTMLElement>('div[class*="rounded-"][class*="border"]')) {
    if (!/bg-panel/.test(panel.className)) continue;
    const box = panel.getBoundingClientRect();
    if (box.width < 60 || box.height < 30) continue;
    for (const el of panel.querySelectorAll<HTMLElement>('*')) {
      const ownText = [...el.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => (node.textContent ?? '').trim())
        .join('');
      const isControl = ['INPUT', 'SELECT', 'BUTTON', 'A', 'VIDEO', 'IMG', 'SVG'].includes(el.tagName);
      if (!ownText && !isControl) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const cs = getComputedStyle(el);
      const pad = (['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const).map((k) => parseFloat(cs[k]));
      const inset = {
        left: rect.left - box.left + pad[3],
        right: box.right - rect.right + pad[1],
        bottom: box.bottom - rect.bottom + pad[2],
        top: rect.top - box.top + pad[0],
      };
      if (inset.left < 8 || inset.right < 8 || inset.bottom < 8 || inset.top < 8) {
        flush.push(`${el.tagName}.${String(el.className).slice(0, 40)} "${ownText.slice(0, 24)}"`);
      }
    }
  }

  // 2. Visible copy (excluding <option> data and masked key material).
  const clone = main.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('select, option, video, svg').forEach((el) => el.remove());
  const text = clone.innerText;
  const caps = [...new Set(text.match(/\b[A-Z]{2,}(?:[ ·_-][A-Z0-9]{2,})*\b/g) ?? [])].filter(
    (token) => token.length >= 3 && !allow.has(token) && !/•/.test(token),
  );
  const underscores = [...new Set(text.match(/\b[\w.@/-]*_[\w.@/-]*/g) ?? [])].filter((token) => !/•/.test(token));

  // 3. No element is styled in full caps.
  const uppercaseNodes: string[] = [];
  for (const el of main.querySelectorAll<HTMLElement>('*')) {
    if (getComputedStyle(el).textTransform !== 'uppercase') continue;
    const own = [...el.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => (node.textContent ?? '').trim())
      .join(' ');
    const words = own.split(/[\s·/]+/).filter((word) => word.length >= 3);
    if (words.some((word) => !allow.has(word))) uppercaseNodes.push(own.slice(0, 30));
  }

  // 4. One font family for all visible text.
  const families = new Set<string>();
  for (const el of main.querySelectorAll<HTMLElement>('*')) {
    if (el.tagName === 'SOURCE') continue;
    const own = [...el.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim(),
    );
    if (own) families.add(getComputedStyle(el).fontFamily);
  }

  return { flush, caps, underscores, uppercaseNodes, families: [...families] };
}
