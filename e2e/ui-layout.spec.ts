import { expect, test, type Page } from '@playwright/test';

/** Every route must render exactly one `<h1>` that matches its navigation label (CONSIST-001, A11Y-006). */
const ROUTES: [string, string][] = [
  ['/', 'Dashboard'],
  ['/journey', 'Create a video'],
  ['/series', 'Series'],
  ['/scripts', 'Script studio'],
  ['/videos', 'Video library'],
  ['/editor', 'Video editor'],
  ['/platforms', 'Social accounts'],
  ['/calendar', 'Publishing calendar'],
  ['/automation', 'Automation'],
  ['/providers', 'AI providers'],
  ['/billing', 'Usage & billing'],
  ['/analytics', 'Analytics'],
  ['/settings', 'Settings'],
];

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible({ timeout: 15_000 });
}

async function expectNoHorizontalOverflow(page: Page) {
  const offenders = await page.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.right > window.innerWidth + 1;
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`),
  );
  expect(offenders).toEqual([]);
}

test.describe('route titles and reflow', () => {
  test('every route has one h1 matching its navigation label', async ({ page }) => {
    await signIn(page);
    for (const [route, title] of ROUTES) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    }
  });

  test('no route clips its content horizontally at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    for (const [route] of ROUTES) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expectNoHorizontalOverflow(page);
    }
  });

  test('links never wrap buttons', async ({ page }) => {
    await signIn(page);
    for (const [route] of ROUTES) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('a button')).toHaveCount(0);
    }
  });
});
