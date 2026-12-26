import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 2 / T017 HTTP-mode browser flows against a running local stack (Compose frontend or the
 * Vite dev server with VITE_API_MODE=http). They exercise the migrated identity & workspace slice:
 *
 *   login → workspace update → reload/persistence → profile/preferences persistence →
 *   expired-session return to login → cross-workspace denial with a second registered user.
 *
 * Requirements for the target stack:
 *   - E2E_BASE_URL points at the SPA (e.g. http://localhost:3000)
 *   - E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD match the backend bootstrap administrator
 *   - YIPPILO_ALLOW_REGISTRATION=true on the backend enables the cross-workspace test's second user
 *     (the test skips explicitly with a message if registration is disabled)
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... pnpm test:e2e -- --grep '@phase-2'
 */
const baseUrl = process.env.E2E_BASE_URL;
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@yippilo.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '';

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Workspace' })).toBeVisible();
}

async function isSignedIn(page: Page) {
  await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
}

test.describe('@phase-2 @http-phase2 HTTP identity and workspace flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode identity/workspace flows against a running stack',
  );

  test('login → workspace update → reload read-back with persisted session', async ({ page }) => {
    await signIn(page, adminEmail, adminPassword);

    const select = page.getByRole('combobox', { name: 'Workspace' });
    const workspaceId = await select.inputValue();
    expect(workspaceId).not.toBe('');

    const suffix = Date.now();
    const newName = `E2E Workspace ${suffix}`;
    await page.getByLabel('Workspace name', { exact: true }).fill(newName);
    await page.getByLabel('Timezone', { exact: true }).fill('Asia/Kolkata');
    await page.getByLabel('Currency', { exact: true }).fill('EUR');
    await page.getByRole('button', { name: /Save workspace/ }).click();
    await expect(page.getByText(`Saved workspace “${newName}”.`)).toBeVisible();

    await page.reload();
    await isSignedIn(page);
    await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toHaveCount(0);
    await expect(page).toHaveTitle(/Yippilo/);
    await expect(page.getByRole('combobox', { name: 'Workspace' })).toHaveValue(workspaceId);
    await expect(page.getByLabel('Workspace name', { exact: true })).toHaveValue(newName);
    await expect(page.getByLabel('Timezone', { exact: true })).toHaveValue('Asia/Kolkata');
    await expect(page.getByLabel('Currency', { exact: true })).toHaveValue('EUR');
    await expect(page.getByRole('option', { name: new RegExp(newName) })).toHaveCount(1);
  });

  test('workspace selector switches workspaces and remembers the selection after reload', async ({
    page,
  }) => {
    await signIn(page, adminEmail, adminPassword);

    const select = page.getByRole('combobox', { name: 'Workspace' });
    const originalId = await select.inputValue();
    const originalName = await page.getByLabel('Workspace name', { exact: true }).inputValue();
    const extraName = `E2E Second ${Date.now()}`;

    await page.getByLabel(/New workspace name/).fill(extraName);
    await page.getByRole('button', { name: /Create workspace/ }).click();
    await expect(page.getByRole('option', { name: new RegExp(extraName) })).toHaveCount(1);
    await expect(page.getByLabel('Workspace name', { exact: true })).toHaveValue(extraName);
    const createdId = await select.inputValue();
    expect(createdId).not.toBe(originalId);

    await select.selectOption(originalId);
    await expect(page.getByLabel('Workspace name', { exact: true })).toHaveValue(originalName);

    await page.reload();
    await isSignedIn(page);
    await expect(page.getByRole('combobox', { name: 'Workspace' })).toHaveValue(originalId);
    await expect(page.getByLabel('Workspace name', { exact: true })).toHaveValue(originalName);
  });

  test('profile and preferences update persists across reload', async ({ page }) => {
    await signIn(page, adminEmail, adminPassword);

    const newDisplayName = `E2E Admin ${Date.now()}`;
    const displayName = page.getByLabel('Display name', { exact: true });
    await expect(displayName).not.toHaveValue('');
    await displayName.fill(newDisplayName);
    await page.getByLabel(/Locale preference/).fill('en-GB');
    await page.getByLabel(/Timezone preference/).fill('Europe/London');
    await page.getByLabel('Theme preference', { exact: true }).selectOption('light');
    await page.getByRole('button', { name: /Save profile/ }).click();
    await expect(page.getByText('Profile and preferences saved.')).toBeVisible();

    await page.reload();
    await isSignedIn(page);
    await expect(page.getByText(newDisplayName).first()).toBeVisible();
    await expect(page.getByLabel('Display name', { exact: true })).toHaveValue(newDisplayName);
    await expect(page.getByLabel(/Locale preference/)).toHaveValue('en-GB');
    await expect(page.getByLabel(/Timezone preference/)).toHaveValue('Europe/London');
    await expect(page.getByLabel('Theme preference', { exact: true })).toHaveValue('light');
  });

  test('expired session returns to login with an explicit notice and allows re-login', async ({
    page,
  }) => {
    await signIn(page, adminEmail, adminPassword);
    await page.context().clearCookies({ name: 'YIPPILO_SESSION' });

    await page.getByRole('link', { name: 'Series', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText(
      'Your session has expired. Please sign in again.',
    );

    await page.getByLabel('Email', { exact: true }).fill(adminEmail);
    await page.getByLabel(/Password/).fill(adminPassword);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('link', { name: 'Settings' })).toBeVisible({ timeout: 15_000 });
  });

  test('second user is denied access to another workspace and only sees their own', async ({
    page,
    browser,
  }) => {
    await signIn(page, adminEmail, adminPassword);
    const adminWorkspaceId = await page.getByRole('combobox', { name: 'Workspace' }).inputValue();
    const adminWorkspaceName = await page.getByLabel('Workspace name', { exact: true }).inputValue();

    const suffix = Date.now();
    const email = `e2e-user-${suffix}@yippilo.local`;
    const password = `e2e-member-pass-${suffix}`;

    const sessionResponse = await page.request.get('/api/v1/auth/session');
    expect(sessionResponse.status()).toBe(200);
    const sessionBody = (await sessionResponse.json()) as { csrfToken?: string };
    const registerResponse = await page.request.post('/api/v1/auth/register', {
      headers: { 'X-XSRF-TOKEN': sessionBody.csrfToken ?? '' },
      data: { email, password, displayName: `E2E Member ${suffix}` },
    });
    if (registerResponse.status() === 403) {
      test.skip(
        true,
        'Registration is disabled on the target stack; start it with YIPPILO_ALLOW_REGISTRATION=true',
      );
    }
    expect(registerResponse.status(), await registerResponse.text()).toBe(201);

    const memberContext = await browser.newContext({ baseURL: baseUrl ?? '' });
    const memberPage = await memberContext.newPage();
    try {
      await signIn(memberPage, email, password);
      const memberSelect = memberPage.getByRole('combobox', { name: 'Workspace' });
      await expect(memberSelect).toBeDisabled();
      await expect(memberSelect.locator('option')).toHaveText(['No workspaces']);

      const denied = await memberPage.evaluate(async (workspaceId) => {
        const response = await fetch(`/api/v1/workspaces/${workspaceId}`, {
          credentials: 'include',
        });
        return {
          status: response.status,
          contentType: response.headers.get('content-type') ?? '',
          body: (await response.json()) as { code?: string },
        };
      }, adminWorkspaceId);
      expect(denied.status).toBe(403);
      expect(denied.contentType).toContain('application/problem+json');
      expect(denied.body.code).toBe('WORKSPACE_ACCESS_DENIED');

      // The second user creates their own workspace; the selector lists only that workspace.
      const ownWorkspaceName = `E2E Member Space ${suffix}`;
      await memberPage.getByLabel(/New workspace name/).fill(ownWorkspaceName);
      await memberPage.getByRole('button', { name: /Create workspace/ }).click();
      await expect(memberPage.getByRole('option', { name: new RegExp(ownWorkspaceName) })).toHaveCount(1);
      const memberWorkspaceId = await memberSelect.inputValue();
      expect(memberWorkspaceId).not.toBe('');
      expect(memberWorkspaceId).not.toBe(adminWorkspaceId);

      const optionTexts = await memberSelect.locator('option').allTextContents();
      expect(optionTexts.join(' | ')).not.toContain(adminWorkspaceName);

      const visibility = await memberPage.evaluate(async (workspaceId) => {
        const list = (await fetch('/api/v1/workspaces', { credentials: 'include' }).then((r) =>
          r.json(),
        )) as { items: Array<{ id: string }> };
        const probe = await fetch(`/api/v1/workspaces/${workspaceId}`, {
          credentials: 'include',
        });
        return { ids: list.items.map((item) => item.id), adminStatus: probe.status };
      }, adminWorkspaceId);
      expect(visibility.ids).toEqual([memberWorkspaceId]);
      expect(visibility.ids).not.toContain(adminWorkspaceId);
      expect(visibility.adminStatus).toBe(403);
    } finally {
      await memberContext.close();
    }
  });
});
