import { expect, test } from '@playwright/test';

/**
 * Persona shell smoke (works against any deployment, signed out): public landing, sign-in and
 * sign-up navigation, and the absence of the workspace-era routes.
 */
test.describe('@phase-persona persona shell (signed out)', () => {
  test('landing page shows the hero, Start creating CTA and auth links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Turn a niche into ready-to-post videos/i })).toBeVisible();
    await expect(page.getByAltText(/vertical AI video/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /Start creating/i }).first()).toBeVisible();
    await page.getByRole('link', { name: /^Sign in$/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Sign in to Yippilo Studio' })).toBeVisible();
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
  });

  test('sign-up form validates the password length before submitting', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.getByLabel('Display name').fill('Creator');
    await page.getByLabel('Email').fill('creator@example.com');
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByLabel('Confirm password').fill('short');
    await page.getByRole('button', { name: /Create account/i }).click();
    await expect(page.getByText(/Password must be at least 10 characters/i)).toBeVisible();
  });

  test('retired workspace-era routes are not reachable while signed out', async ({ page }) => {
    await page.goto('/scripts');
    await expect(page.getByRole('heading', { name: /Turn a niche into ready-to-post videos/i })).toBeVisible();
  });
});
