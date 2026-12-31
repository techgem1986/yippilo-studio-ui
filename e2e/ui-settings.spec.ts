import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** Settings → Social accounts: panel padding and a way back to Create Video (LAYOUT-004, CONSIST-004). */
test.describe('Settings social accounts panel', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('panel content is inset from every border', async ({ page }) => {
    await page.goto('/settings?tab=social');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByText('Connected accounts')).toBeVisible();
    const panels = await page.evaluate(() => {
      return [...document.querySelectorAll<HTMLElement>('main div.rounded-xl.border')].map((panel) => {
        const box = panel.getBoundingClientRect();
        // Skip the PanelHeader (first child) and measure the padded body plus its own padding.
        const body = panel.children[panel.children.length - 1] as HTMLElement;
        const style = getComputedStyle(body);
        const rect = body.getBoundingClientRect();
        return {
          left: rect.left - box.left + parseFloat(style.paddingLeft),
          right: box.right - rect.right + parseFloat(style.paddingRight),
          bottom: box.bottom - rect.bottom + parseFloat(style.paddingBottom),
        };
      });
    });
    expect(panels.length).toBeGreaterThanOrEqual(2);
    for (const edge of panels) {
      expect(edge.left).toBeGreaterThanOrEqual(12);
      expect(edge.right).toBeGreaterThanOrEqual(12);
      expect(edge.bottom).toBeGreaterThanOrEqual(12);
    }
  });

  test('offers a labelled link back to Create Video', async ({ page }) => {
    await page.goto('/settings?tab=social');
    const back = page.getByRole('link', { name: /back to.*create video/i });
    await expect(back).toBeVisible();
    await back.click();
    await expect(page).toHaveURL(/\/journey$/);
  });
});
