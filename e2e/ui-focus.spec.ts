import { expect, test } from '@playwright/test';
import { hasSessionCredentials, signIn } from './support/session';

/** Keyboard focus indicator on every button / button-styled link (A11Y-001, A11Y-004). */
test.describe('visible focus indicator and disabled labels (A11Y-001, A11Y-004)', () => {
  test.skip(!hasSessionCredentials, 'Set E2E_BASE_URL, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run signed-in checks');

  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  async function focusWithKeyboard(page: import('@playwright/test').Page, control: import('@playwright/test').Locator) {
    await control.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }

  async function paintsFocusRing(control: import('@playwright/test').Locator): Promise<boolean> {
    return control.evaluate((el) => {
      if (!el.matches(':focus-visible')) return false;
      const cs = getComputedStyle(el);
      const parts = cs.boxShadow.split(/,(?![^(]*\))/);
      const painted = parts.some(
        (p) => !/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px/.test(p) && !/^oklab\(0 0 0 \/ 0\)/.test(p),
      );
      return painted || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2);
    });
  }

  test('primary CTA, ghost icon button and secondary button paint a focus ring', async ({ page }) => {
    await page.goto('/series');
    const cta = page.locator('a.bg-primary-strong', { hasText: 'Create Video' }).first();
    await expect(cta).toBeVisible();
    await focusWithKeyboard(page, cta);
    expect(await paintsFocusRing(cta)).toBe(true);

    const palette = page.getByRole('button', { name: 'Search pages (⌘K)' });
    await focusWithKeyboard(page, palette);
    expect(await paintsFocusRing(palette)).toBe(true);

    await page.goto('/journey');
    const startOver = page.getByRole('button', { name: 'Start over' });
    await focusWithKeyboard(page, startOver);
    expect(await paintsFocusRing(startOver)).toBe(true);
  });

  test('the focus indicator is visible in the light theme too', async ({ page }) => {
    await page.goto('/series');
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await page.goto('/series');
    const cta = page.locator('a.bg-primary-strong', { hasText: 'Create Video' }).first();
    await focusWithKeyboard(page, cta);
    expect(await paintsFocusRing(cta)).toBe(true);
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  });

  test('disabled Next keeps a legible label instead of fading to transparent', async ({ page }) => {
    await page.goto('/journey');
    const next = page.getByRole('button', { name: 'Next' });
    await expect(next).toBeDisabled();
    const style = await next.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { opacity: Number(cs.opacity), color: cs.color, background: cs.backgroundColor };
    });
    expect(style.opacity).toBeGreaterThanOrEqual(0.6);
    // The muted label sits on the panel-2 surface, not on the primary fill.
    expect(style.background).not.toBe('rgb(11, 96, 234)');
  });
});
