import { expect, test } from '@playwright/test';

/** Signed-out auth screens: error copy, recovery path, brand panel copy and CTAs. */
test.describe('auth screens (COPY-001, COPY-002, COPY-007, CONSIST-006, CONSIST-002, FLOW-005)', () => {
  test('a wrong password reads as a sentence, not a debug record', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('admin@yippilo.local');
    await page.getByLabel('Password', { exact: true }).fill('definitely-the-wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    const alert = await page.locator('[role="alert"]').first().innerText();
    expect(alert).toMatch(/email or password/i);
    expect(alert).not.toMatch(/INVALID_CREDENTIALS|request [0-9a-f-]{8,}/);
    // The code and request id stay reachable for support.
    await expect(page.getByText('Details for support')).toBeVisible();
  });

  test('a dropped connection explains what happened and keeps the typed values', async ({ page }) => {
    await page.route('**/api/v1/auth/register', (route) => route.abort());
    await page.goto('/signup');
    await page.getByLabel('Display name').fill('Priya');
    await page.getByLabel('Email').fill('priya.audit@yippilo.local');
    await page.getByLabel('Password', { exact: true }).fill('abcdefghij');
    await page.getByLabel('Confirm password').fill('abcdefghij');
    await page.getByRole('button', { name: 'Create account' }).click();
    const alert = await page.locator('[role="alert"]').first().innerText();
    expect(alert).not.toContain('Failed to fetch');
    expect(alert).toMatch(/try again/i);
    await expect(page.getByLabel('Display name')).toHaveValue('Priya');
    await expect(page.getByLabel('Email')).toHaveValue('priya.audit@yippilo.local');
  });

  test('the brand panel copy supports its own titles', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to Yippilo Studio' })).toBeVisible();
    const body = await page.locator('body').innerText();
    expect(body).not.toMatch(/signs you in with a secure session/i);
    expect(body).not.toMatch(/included credits/i);
    expect(body).toMatch(/Your videos stay in your studio/);
  });

  test('sign-up offers the same Back to home link as sign-in', async ({ page }) => {
    await page.goto('/signup');
    const link = page.getByRole('link', { name: 'Back to home' });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('Forgot your password? explains what to do without sending a request', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));
    await page.goto('/login');
    const forgot = page.getByRole('link', { name: /forgot/i });
    await expect(forgot).toBeVisible();
    await forgot.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Password reset is not available/i)).toBeVisible();
    const back = page.getByRole('button', { name: 'Back to sign in' });
    await expect(back).toBeVisible();
    const mutation = requests.filter((entry) => !entry.startsWith('GET '));
    expect(mutation).toEqual([]);
    await back.click();
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  });

  test('signed-out CTAs never mislabel the sign-up link as Create Video', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Create Video' })).toHaveCount(0);
    const start = page.getByRole('link', { name: 'Start creating' }).first();
    await expect(start).toHaveAttribute('href', '/signup');
    await page.goto('/login');
    await expect(page).toHaveTitle(/Sign in · Yippilo Studio/);
    await page.goto('/signup');
    await expect(page).toHaveTitle(/Create your account · Yippilo Studio/);
  });
});
