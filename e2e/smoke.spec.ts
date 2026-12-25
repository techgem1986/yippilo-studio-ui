import { expect, test } from '@playwright/test';

/**
 * Phase 1 browser smoke in mock mode: the SPA boots from a fresh browser profile, signs in and
 * reaches the dashboard. This replaces the ad-hoc CDP smoke for startup/health coverage.
 *
 * @phase-1
 */
test.describe('@phase-1 prototype startup smoke', () => {
  test('signs in and renders the dashboard without console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });

    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('link', { name: /dashboard/i }).first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('navigates to the provider hub and renders provider cards', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible({ timeout: 15000 });

    await page.goto('/providers');

    await expect(page.getByRole('heading', { name: 'AI Providers' })).toBeVisible();
    await expect(page.getByText('Google Gemini').first()).toBeVisible();
  });
});
