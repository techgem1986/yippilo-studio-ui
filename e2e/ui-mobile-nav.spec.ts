import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** Mobile navigation drawer behaves like a dialog (A11Y-002). */
test.describe('mobile navigation drawer (A11Y-002)', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('takes focus, traps Tab, closes on Escape and restores focus', async ({ page }) => {
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'Open navigation' });
    await expect(menu).toBeVisible();
    await expect(page.locator('aside')).toBeHidden();

    await menu.click();
    const dialog = page.locator('[role="dialog"][aria-label="Navigation"]');
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);

    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(menu).toBeFocused();
  });

  test('closing with the Close navigation button returns focus to the menu button', async ({ page }) => {
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'Open navigation' });
    await menu.click();
    await page.getByRole('button', { name: 'Close navigation' }).click();
    await expect(page.locator('[role="dialog"][aria-label="Navigation"]')).toHaveCount(0);
    await expect(menu).toBeFocused();
  });
});
