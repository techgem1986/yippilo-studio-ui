import { expect, test } from '@playwright/test';

/**
 * HTTP-mode account creation against a running local stack (FR-AUTH-001): the SPA posts
 * `POST /api/v1/auth/register` and then signs the new account in, because registration returns the
 * created user without a session.
 *
 * Requirements for the target stack:
 *   - E2E_BASE_URL points at the SPA (e.g. http://localhost:3000)
 *   - YIPPILO_ALLOW_REGISTRATION=true enables registration; otherwise the test skips explicitly
 *     with a message instead of passing silently
 *
 * Run: E2E_BASE_URL=http://localhost:3000 YIPPILO_ALLOW_REGISTRATION=true pnpm test:e2e -- --grep '@http-phase2'
 *
 * @phase-2 @http-phase2
 */
const baseUrl = process.env.E2E_BASE_URL;

test.describe('@phase-2 @http-phase2 HTTP account creation', () => {
  test.skip(!baseUrl, 'Set E2E_BASE_URL to the running local stack to execute HTTP-mode signup checks');

  test('creates a new account over POST /api/v1/auth/register and signs it in', async ({ page }) => {
    const suffix = Date.now();
    const email = `e2e-signup-${suffix}@yippilo.local`;
    const password = `e2e-signup-pass-${suffix}`;

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();

    await page.getByLabel('Display name').fill(`E2E Signup ${suffix}`);
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm password').fill(password);

    const registerResponse = page.waitForResponse(
      (response) => response.url().endsWith('/api/v1/auth/register') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Create account' }).click();
    const response = await registerResponse;
    if (response.status() === 403) {
      test.skip(
        true,
        'Registration is disabled on the target stack; start it with YIPPILO_ALLOW_REGISTRATION=true',
      );
    }
    expect(response.status(), await response.text()).toBe(201);

    // The store signs the new account in through POST /api/v1/auth/login, so the shell loads.
    await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
  });
});
