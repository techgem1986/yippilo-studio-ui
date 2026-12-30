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

  test('creates a new account from the sign-in screen and lands in the workspace', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();

    const suffix = Date.now();
    await page.getByLabel('Display name').fill('E2E Creator');
    await page.getByLabel('Email', { exact: true }).fill(`e2e.creator.${suffix}@yippilo.local`);

    // Client-side validation mirrors the backend policy before any request is sent.
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByLabel('Confirm password').fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('alert')).toHaveText('Password must be at least 10 characters.');

    await page.getByLabel('Password', { exact: true }).fill('e2e-long-enough-password');
    await page.getByLabel('Confirm password').fill('e2e-long-enough-password');
    await page.getByRole('button', { name: 'Create account' }).click();

    // A brand-new account gets its own empty studio, greeted as a first run (FLOW-001).
    await expect(page.getByRole('heading', { name: /welcome, E2E Creator/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Start here' })).toBeVisible();
    await expect(page.getByText('USB-C cables that quietly throttle your laptop')).toHaveCount(0);
  });

  test('navigates to the provider hub and renders provider cards', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible({ timeout: 15000 });

    await page.goto('/providers');

    await expect(page.getByRole('heading', { name: 'AI providers' })).toBeVisible();
    await expect(page.getByText('Google Gemini').first()).toBeVisible();
  });
});
