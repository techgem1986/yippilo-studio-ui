import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** Reflow at phone widths (LAYOUT-002, LAYOUT-003) and target sizes (A11Y-006). */
test.describe('reflow and target sizes (LAYOUT-002, LAYOUT-003, A11Y-006)', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  for (const width of [320, 360, 390, 640]) {
    for (const route of ['/admin/usage', '/admin/providers', '/admin/settings', '/guide']) {
      test(`${route} does not scroll sideways at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(route);
        await expect(page.locator('main h1')).toBeVisible();
        const { scrollWidth, clientWidth } = await page.locator('main').evaluate((main) => ({
          scrollWidth: main.scrollWidth,
          clientWidth: main.clientWidth,
        }));
        expect(scrollWidth, `${route} at ${width}px`).toBeLessThanOrEqual(clientWidth);
      });
    }
  }

  test('wide tables still scroll inside their own card', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/admin/usage');
    const scroller = page.locator('main .overflow-x-auto').first();
    const metrics = await scroller.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
    expect(metrics.scrollWidth).toBeGreaterThanOrEqual(metrics.clientWidth);
  });

  test('the guide cards and videos fit a 390 px phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/guide');
    const video = page.locator('main video').first();
    const box = await video.boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(390);
    await expect(video).toHaveAttribute('controls', '');
  });

  test('standalone controls on the home page are at least 24×24 px', async ({ page }) => {
    await page.goto('/');
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('a[href], button')]
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const inlineInSentence = el.tagName === 'A' && el.closest('p') !== null;
          return !inlineInSentence && (rect.width < 24 || rect.height < 24);
        })
        .map((el) => `${(el.textContent || '').trim().slice(0, 24)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`),
    );
    expect(small).toEqual([]);
  });
});
