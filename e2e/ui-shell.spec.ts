import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

const ROUTES = ['/', '/journey', '/series', '/videos', '/settings', '/guide', '/admin/usage', '/admin/providers', '/admin/settings'];

/** Shell semantics: one h1 per screen, per-route tab titles, sidebar tooltips (A11Y-003, A11Y-007, CONSIST-007). */
test.describe('shell headings, document titles and sidebar tooltips', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  for (const route of ROUTES) {
    test(`${route} has exactly one h1 and its own document title`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveCount(1);
      const title = await page.title();
      expect(title).toMatch(/ · Yippilo Studio$/);
      expect(title).not.toBe('Yippilo Studio');
    });
  }

  test('the Series tab is titled "Series · Yippilo Studio"', async ({ page }) => {
    await page.goto('/series');
    await expect(page).toHaveTitle(/Series · Yippilo Studio/);
  });

  test('the sidebar account name carries the full name as a tooltip', async ({ page }) => {
    await page.goto('/');
    const name = page.locator('aside .truncate.text-xs.font-semibold');
    await expect(name).toHaveAttribute('title', /.+/);
  });

  test('the unknown route is titled "Page not found · Yippilo Studio" with one h1', async ({ page }) => {
    await page.goto('/totally-made-up');
    await expect(page).toHaveTitle(/Page not found · Yippilo Studio/);
    await expect(page.locator('h1')).toHaveCount(1);
  });
});
