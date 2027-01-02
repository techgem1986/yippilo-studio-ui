import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** AI Providers screen: plain-language copy, findable models, destructive Delete (COPY-003/005/006, FLOW-003, CONSIST-001/003, LAYOUT-005). */
test.describe('AI Providers screen', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test('is written for a creator, not for the engineer who built it', async ({ page }) => {
    await page.goto('/admin/providers');
    await expect(page.getByRole('heading', { name: 'AI Providers' })).toBeVisible();
    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/SSRF|loopback|openai_compatible|adapter catalog|backed by the local API/);
    expect(text).not.toMatch(/\b1 retries\b/);
    expect(text).not.toMatch(/BYOK|billing gateway|local build/);
    expect(text).not.toMatch(/Estimated spend|Spending limits|Monthly budget|VISUAL_CHECK/);
    expect(text).not.toMatch(/\b[A-Z]{2,}(_[A-Z]+)+\b/);
  });

  test('the sidebar label, topbar title and page heading agree', async ({ page }) => {
    await page.goto('/admin/providers');
    const nav = await page.locator('aside a[aria-current="page"]').innerText();
    expect((await page.locator('main h1').innerText()).trim()).toBe(nav.trim());
  });

  test('the model list is collapsed at rest, searchable and paged', async ({ page }) => {
    await page.goto('/admin/providers');
    await expect(page.getByRole('heading', { name: 'AI Providers' })).toBeVisible();
    await expect(page.getByText(/models discovered/)).toBeVisible();
    const stats = await page.evaluate(() => {
      const main = document.querySelector('main') as HTMLElement;
      const chips = [...document.querySelectorAll('button')].filter((button) =>
        /^(Add|Remove) .* capability for/.test(button.getAttribute('aria-label') || ''),
      );
      return { height: main.scrollHeight, chips: chips.length };
    });
    expect(stats.chips).toBeLessThanOrEqual(120);
    expect(stats.chips).toBe(0);
    expect(stats.height).toBeLessThanOrEqual(6000);

    await page.getByRole('button', { name: 'Show models' }).click();
    const search = page.getByLabel('Search models');
    await expect(search).toBeVisible();
    const total = await page.locator('main').innerText();
    expect(total).toMatch(/Page 1 of \d+/);
    await search.fill('gemma');
    await expect(page.getByRole('button', { name: /capability for/i }).first()).toBeVisible();
    const filtered = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')].filter((button) =>
        /^(Add|Remove) .* capability for/.test(button.getAttribute('aria-label') || ''),
      );
      return new Set(buttons.map((button) => (button.getAttribute('aria-label') || '').split(' capability for ')[1] ?? '')).size;
    });
    expect(filtered).toBeLessThanOrEqual(15);
  });

  test('discovered models and task routing stay the same height when expanded', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/admin/providers');
    await expect(page.getByRole('button', { name: 'Show models' })).toBeVisible();
    await page.getByRole('button', { name: 'Show models' }).click();

    const models = await page.getByTestId('discovered-models-column').boundingBox();
    const routing = await page.getByTestId('task-routing-column').boundingBox();
    if (!models || !routing) throw new Error('Provider columns are not visible.');
    expect(Math.abs(models.height - routing.height)).toBeLessThanOrEqual(1);
  });

  test('provider Delete is styled as destructive and asks for confirmation', async ({ page }) => {
    await page.goto('/admin/providers');
    await expect(page.getByRole('heading', { name: 'AI Providers' })).toBeVisible();
    const del = page.getByRole('button', { name: /Delete provider/ }).first();
    await del.scrollIntoViewIfNeeded();
    await expect(del).toHaveClass(/danger/);
    const label = await del.getAttribute('aria-label');
    await del.click();
    const confirm = page.getByRole('button', { name: /Confirm delete provider/ }).first();
    await expect(confirm).toBeVisible();
    await expect(confirm).toHaveAttribute('aria-label', label!.replace('Delete provider', 'Confirm delete provider'));
    // Nothing is deleted until the second click: the provider row is still on screen.
    await expect(page.locator('main table').first()).toContainText(label!.replace('Delete provider ', ''));
  });

  test('the provider template dropdown shows readable option names', async ({ page }) => {
    await page.goto('/admin/providers');
    const select = page.locator('main select').first();
    const optionText = await select.evaluate((el) => {
      const options = [...(el as HTMLSelectElement).options];
      return options.map((option) => option.text);
    });
    expect(optionText.length).toBeGreaterThan(0);
    for (const text of optionText) expect(text).not.toMatch(/_/);
    expect(optionText.join(' ')).not.toMatch(/Deepgram|OpenRouter|Pollinations|OpenAI-compatible/i);
  });
});
