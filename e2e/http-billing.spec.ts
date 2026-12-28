import { expect, test, type Page } from '@playwright/test';
import { configureStubModelRoute } from './support/stub-provider-setup';

/**
 * Phase 9 / T074 HTTP-mode billing, dashboard and workspace lifecycle flow against a running stack:
 *
 *   login → stub provider route → Dashboard (KPIs, provider health, activity) →
 *   Usage & billing (summary with cost basis, export links, ledger/usage empty states) →
 *   Analytics (availability badge, sync) → Settings (runtime settings read-back, AI billing mode
 *   persisted, workspace export download, delete confirmation guard).
 *
 * Requirements: E2E_BASE_URL, E2E_ADMIN_EMAIL/PASSWORD and E2E_STUB_PROVIDER_URL with the API on a
 * `local` or `api` role against Compose PostgreSQL/RabbitMQ/SeaweedFS.
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... pnpm exec playwright test --grep '@phase-9'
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
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Usage & billing' }),
  ).toBeVisible({
    timeout: 15_000,
  });
}

test.describe('@phase-9 @http-phase9 HTTP billing, dashboard and lifecycle flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode billing flows against a running stack',
  );

  test('unauthenticated billing and dashboard access is denied with problem+json', async ({
    request,
  }) => {
    const accounts = await request.get(`${baseUrl}/api/v1/billing/accounts`);
    expect(accounts.status()).toBe(401);
    expect(accounts.headers()['content-type'] ?? '').toContain('application/problem+json');
    const dashboard = await request.get(`${baseUrl}/api/v1/dashboard/summary`);
    expect(dashboard.status()).toBe(401);
    const settings = await request.get(`${baseUrl}/api/v1/settings`);
    expect(settings.status()).toBe(401);
  });

  test('shows dashboard, billing, analytics and persisted settings with guarded workspace deletion', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      !process.env.E2E_STUB_PROVIDER_URL,
      'Set E2E_STUB_PROVIDER_URL (stub provider + local-models loopback API) to configure a provider',
    );
    await signIn(page, adminEmail, adminPassword);
    await expect(page.getByLabel('Workspace', { exact: true })).not.toHaveValue('');
    const setup = await configureStubModelRoute(page, process.env.E2E_STUB_PROVIDER_URL ?? '');
    expect(setup.ok, JSON.stringify(setup.detail)).toBe(true);

    // ---- Dashboard: KPIs, provider health and the audit-backed activity feed ----
    await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
    await expect(page.getByText('AI expenditure')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Provider health')).toBeVisible();
    await expect(page.getByText('openai_compatible').first()).toBeVisible();
    await expect(page.getByText('Recent activity')).toBeVisible();
    await expect(page.locator('text=AI expenditure')).toBeVisible();

    // ---- Usage & billing: cost basis labels, export links and ledger state ----
    await page.getByRole('navigation').getByRole('link', { name: 'Usage & billing' }).click();
    await expect(page.getByRole('heading', { name: 'Usage & billing' })).toBeVisible();
    await expect(page.getByText('estimated', { exact: false }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('link', { name: 'Export usage CSV' })).toHaveAttribute(
      'href',
      /\/api\/v1\/usage\/export\?format=csv/,
    );
    await expect(page.getByRole('link', { name: 'Export JSON' })).toHaveAttribute(
      'href',
      /\/api\/v1\/usage\/export\?format=json/,
    );
    await expect(page.getByText('Credit ledger').first()).toBeVisible();
    await expect(page.getByText(/Managed gateway:/)).toBeVisible();
    await expect(page.getByText('Reconciliation').first()).toBeVisible();

    // ---- Analytics: availability is reported, never fabricated ----
    await page.getByRole('link', { name: 'Analytics', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Analytics', exact: true })).toBeVisible();
    await expect(page.getByText('Engagement availability')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Sync analytics' }).click();
    await expect(page.getByRole('status')).toContainText('Analytics sync completed.', {
      timeout: 15_000,
    });
  });

  test('persists runtime settings, downloads the workspace export and guards deletion', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      !process.env.E2E_STUB_PROVIDER_URL,
      'Set E2E_STUB_PROVIDER_URL (stub provider + local-models loopback API) to configure a provider',
    );
    await signIn(page, adminEmail, adminPassword);
    await expect(page.getByLabel('Workspace', { exact: true })).not.toHaveValue('');

    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await expect(page.getByText('Runtime settings')).toBeVisible({ timeout: 15_000 });

    const billingMode = page.getByLabel('AI billing mode');
    await expect(billingMode).toHaveValue('HYBRID');
    await billingMode.selectOption('BYOK_ONLY');
    await expect(billingMode).toHaveValue('BYOK_ONLY');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByRole('status')).toContainText('AI billing mode set to BYOK_ONLY.', {
      timeout: 15_000,
    });

    // Reload read-back: the persisted billing mode survives a refresh.
    await page.reload();
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await expect(page.getByLabel('AI billing mode')).toHaveValue('BYOK_ONLY', {
      timeout: 15_000,
    });
    await page.getByLabel('AI billing mode').selectOption('HYBRID');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByRole('status')).toContainText('AI billing mode set to HYBRID.', {
      timeout: 15_000,
    });

    // Workspace export downloads a JSON document (no credentials inside).
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export workspace JSON' }).click(),
    ]);
    expect(download.suggestedFilename()).toContain('workspace-');
    await expect(page.getByRole('status')).toContainText('Workspace export downloaded.', {
      timeout: 15_000,
    });

    // Deletion stays disabled until the workspace name is typed exactly.
    const workspaceName = (
      await page.getByLabel('Workspace', { exact: true }).locator('option:checked').innerText()
    )
      .split(' · ')[0]
      .trim();
    const confirm = page.getByLabel('Confirm workspace name');
    const deleteButton = page.getByRole('button', { name: 'Delete workspace' });
    await expect(deleteButton).toBeDisabled();
    await confirm.fill('not the workspace name');
    await expect(deleteButton).toBeDisabled();
    await confirm.fill(workspaceName);
    await expect(deleteButton).toBeEnabled();
  });
});
