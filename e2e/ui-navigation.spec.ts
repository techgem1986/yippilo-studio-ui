import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** Navigation contract: signed-in auth routes, legacy redirects, one label per action (FLOW-004, CONSIST-002). */
test.describe('navigation (FLOW-004, CONSIST-002)', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('signed-in /login and /signup land on home instead of a 404', async ({ page }) => {
    for (const route of ['/login', '/signup']) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole('heading', { name: 'This page does not exist' })).toHaveCount(0);
    }
  });

  test('legacy routes keep their targets', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/create');
    await expect(page).toHaveURL(/\/journey$/);
    await page.goto('/platforms');
    await expect(page).toHaveURL(/\/settings\?tab=social$/);
    await page.goto('/providers');
    await expect(page).toHaveURL(/\/admin\/providers$/);
  });

  test('every control named Create Video opens the wizard', async ({ page }) => {
    for (const route of ['/', '/series', '/guide', '/videos']) {
      await page.goto(route);
      const links = page.getByRole('link', { name: /^Create Video$/ });
      for (const link of await links.all()) {
        await expect(link).toHaveAttribute('href', '/journey');
      }
    }
  });
});
