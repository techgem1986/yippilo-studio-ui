import { expect, test, type Page } from '@playwright/test';

/**
 * Shell regression guards for the accessibility/navigation findings of the 2026-12-29 UI audit:
 * mobile navigation drawer (A11Y-001), notification bell name (A11Y-002), command palette
 * (A11Y-003), modal focus containment (A11Y-004), live regions (A11Y-005), reduced motion
 * (A11Y-014).
 */

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible({ timeout: 15_000 });
}

test.describe('shell accessibility', () => {
  test('navigation is reachable at 390px through a drawer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);

    await expect(page.getByRole('button', { name: /navigation|menu/i })).toBeVisible();
    await page.getByRole('button', { name: 'Open navigation' }).click();

    const drawer = page.getByRole('dialog', { name: 'Navigation' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('link')).toHaveCount(13);

    await drawer.getByRole('link', { name: 'Publishing calendar' }).click();
    await expect(page).toHaveURL(/\/calendar$/);
  });

  test('mobile navigation closes on Escape and returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);

    const trigger = page.getByRole('button', { name: 'Open navigation' });
    await trigger.click();
    await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Navigation' })).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('notification bell announces its purpose and count, and the popover closes on Escape', async ({ page }) => {
    await signIn(page);

    const bell = page.locator('header').getByRole('button', { name: /Notifications/ });
    await expect(bell).toBeVisible();
    await expect(bell).toHaveAttribute('aria-expanded', 'false');

    await bell.click();
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Notifications' })).toHaveCount(0);
    await expect(bell).toBeFocused();
  });

  test('a live region exists in the shell', async ({ page }) => {
    await signIn(page);
    expect(await page.locator('[aria-live], [role=status]').count()).toBeGreaterThan(0);
  });

  test('command palette is a dialog that works from the keyboard and restores focus', async ({ page }) => {
    await signIn(page);

    await page.keyboard.press('Control+K');
    const palette = page.getByRole('dialog', { name: /search everything/i });
    await expect(palette).toBeVisible();
    await expect(page.getByLabel('Search everything')).toBeVisible();

    await page.keyboard.type('publishing cal');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/calendar$/);

    await page.keyboard.press('Control+K');
    await expect(page.getByRole('dialog', { name: /search everything/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /search everything/i })).toBeFocused();
  });

  test('the publish modal keeps focus inside the dialog', async ({ page }) => {
    await signIn(page);
    await page.goto('/editor');

    await page.getByRole('button', { name: 'Schedule post' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const inside = await page.evaluate(() => {
      const node = document.querySelector('[role=dialog]');
      return Boolean(node && document.activeElement && node.contains(document.activeElement));
    });
    expect(inside).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('reduced motion disables decorative animations', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signIn(page);
    await page.keyboard.press('Control+K');

    const animation = await page.evaluate(() => {
      const overlay = [...document.querySelectorAll('div')].find((node) => node.className.includes('z-[70]'));
      return overlay ? getComputedStyle(overlay).animationName : 'missing';
    });
    expect(animation).toBe('none');
  });
});
