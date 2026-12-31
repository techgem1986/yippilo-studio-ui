import { expect, type Page } from '@playwright/test';

/**
 * Credentials for the signed-in specs, read from the environment so no secret lives in git:
 *   E2E_BASE_URL=http://localhost:3100 E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… pnpm test:e2e
 */
export const sessionCredentials = {
  email: process.env.E2E_ADMIN_EMAIL ?? '',
  password: process.env.E2E_ADMIN_PASSWORD ?? '',
};

export const hasSessionCredentials = Boolean(
  process.env.E2E_BASE_URL && sessionCredentials.email && sessionCredentials.password,
);

/** Signs in through the real form so the session cookie and CSRF token come from the backend. */
export async function signIn(page: Page): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(sessionCredentials.email);
  await page.getByLabel('Password', { exact: true }).fill(sessionCredentials.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: /What will you create today\?/ })).toBeVisible();
}
