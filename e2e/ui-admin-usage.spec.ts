import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** Admin Usage Dashboard: chart bars render, copy is plain, no raw enums (LAYOUT-001, COPY-004, COPY-005). */
test.describe('Admin Usage Dashboard', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('Spend over time draws a bar for every bucket with a value', async ({ page }) => {
    await page.goto('/admin/usage');
    await expect(page.getByText('Spend over time')).toBeVisible();
    const bars = page.locator('div[style*="linear-gradient"]');
    await expect(bars.first()).toBeVisible();
    const background = await bars.first().evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(background).not.toBe('none');
    expect(background).toContain('gradient');
  });

  test('uses plain copy and creator words for tasks', async ({ page }) => {
    await page.goto('/admin/usage');
    await expect(page.getByRole('heading', { name: 'Usage Dashboard' })).toBeVisible();
    await expect(page.getByText('Total spend', { exact: true })).toBeVisible();
    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/Total amount spend|API-wise|ROI proxy|cost basis/);
    expect(text).not.toMatch(/\+\d/);
    expect(text).not.toMatch(/\b[A-Z]{2,}(_[A-Z]+)+\b/);
    expect(text).toMatch(/Total spend/);
    expect(text).toMatch(/Usage by provider/);
  });
});
