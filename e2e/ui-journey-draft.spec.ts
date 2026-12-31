import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** Create Video journey: draft persistence, Start over, rail labels and step names. */
test.describe('journey draft, Start over and progress rail (FLOW-001, FLOW-002, FLOW-006, COPY-008)', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('a reload keeps the chosen niche and the current step', async ({ page }) => {
    await page.goto('/journey');
    await page.getByRole('radio', { name: /History/ }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    const rail = page.locator('[aria-label="Journey progress"] [aria-current="step"]');
    await expect(rail).toHaveAttribute('aria-label', 'Step 2 of 9: Language & Voice');

    await page.reload();

    await expect(rail).toHaveAttribute('aria-label', 'Step 2 of 9: Language & Voice');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('radio', { name: /History/ })).toBeChecked();
  });

  test('the draft is stored only under the signed-in user id (no "self" entry)', async ({ page }) => {
    await page.goto('/journey');
    await page.getByRole('radio', { name: /History/ }).check();
    const drafts = await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem('yippilo-studio-ui.journey-drafts') ?? '{}') as Record<string, unknown>,
    );
    expect(Object.keys(drafts)).not.toContain('self');
    expect(Object.keys(drafts).length).toBeGreaterThanOrEqual(1);
  });

  test('Start over asks first, Cancel keeps the choices, confirming resets them', async ({ page }) => {
    await page.goto('/journey');
    await page.getByRole('radio', { name: /Scary stories/ }).check();
    await page.getByRole('button', { name: 'Next' }).click();

    await page.getByRole('button', { name: 'Start over' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/clears the choices/i);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    // Still on step 2 with the niche intact.
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('radio', { name: /Scary stories/ })).toBeChecked();

    await page.getByRole('button', { name: 'Start over' }).click();
    await page.getByRole('button', { name: 'Yes, start over' }).click();
    await expect(page.locator('[aria-label="Journey progress"] [aria-current="step"]')).toHaveAttribute(
      'aria-label',
      'Step 1 of 9: Niche',
    );
    await expect(page.getByRole('radio', { name: /Scary stories/ })).not.toBeChecked();
    await expect(page.getByRole('status').filter({ hasText: /choices were cleared/i })).toBeVisible();
  });

  test('Escape closes the Start over dialog and focus returns to the button', async ({ page }) => {
    await page.goto('/journey');
    await page.getByRole('radio', { name: /Scary stories/ }).check();
    const startOver = page.getByRole('button', { name: 'Start over' });
    await startOver.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(startOver).toBeFocused();
  });

  test('the rail shows step names as text and lets you jump back to a completed step', async ({ page }) => {
    await page.goto('/journey');
    const rail = page.locator('[aria-label="Journey progress"]');
    await expect(rail).toContainText('Niche');
    await expect(rail).toContainText('Publish');

    await page.getByRole('radio', { name: /History/ }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await rail.locator('button', { hasText: 'Niche' }).click();
    await expect(page.getByRole('radio', { name: /History/ })).toBeChecked();
    await expect(rail.locator('[aria-current="step"]')).toHaveAttribute('aria-label', 'Step 1 of 9: Niche');
  });

  test('step 8 is Branding and the last step, 9, is Publish in the rail and the heading', async ({
    page,
  }) => {
    await page.goto('/journey');
    await page.getByRole('radio', { name: /Scary stories/ }).check();
    for (let i = 0; i < 7; i += 1) {
      await page.getByRole('button', { name: 'Next' }).click();
    }
    const rail = page.locator('[aria-label="Journey progress"] [aria-current="step"]');
    await expect(rail).toHaveAttribute('aria-label', 'Step 8 of 9: Branding');
    await expect(page.locator('main h2').first()).toHaveText('Branding');

    await page.getByRole('button', { name: 'Next' }).click();
    await expect(rail).toHaveAttribute('aria-label', 'Step 9 of 9: Publish');
    await expect(page.locator('main h2').first()).toHaveText('Publish');
  });

  test('branding is off by default and its brand name is mandatory once enabled', async ({
    page,
  }) => {
    await page.goto('/journey');
    await page.getByRole('radio', { name: /Scary stories/ }).check();
    for (let i = 0; i < 7; i += 1) {
      await page.getByRole('button', { name: 'Next' }).click();
    }

    // Branding is off by default: no brand name field is shown.
    const brandName = page.getByLabel('Brand name', { exact: true });
    await expect(brandName).toHaveCount(0);
    await page.getByRole('switch', { name: 'Enable branding' }).click();
    await expect(brandName).toBeVisible();

    // The brand name is mandatory: saving from the Publish step refuses to continue without one.
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByLabel('Series name').fill('Branded series');
    await page.getByRole('button', { name: 'Save series' }).click();
    await expect(page.locator('[role="alert"]')).toContainText('brand name');
  });
});
