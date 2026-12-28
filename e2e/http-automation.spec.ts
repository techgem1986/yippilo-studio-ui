import { expect, test, type Page } from '@playwright/test';
import { configureStubModelRoute } from './support/stub-provider-setup';

/**
 * Phase 8 / T066 HTTP-mode automation flow against a running local stack:
 *
 *   login → stub provider route → seeded content series → Automation engine →
 *   create a daily automation (manual script/video/publishing approvals) → "Run now" →
 *   the run stops at the script approval gate with a persisted note → reload read-back →
 *   pause (run-now disabled) → reload read-back → resume → delete automation → cleanup series.
 *
 * Requirements: E2E_BASE_URL (Vite HTTP mode or Compose frontend), E2E_ADMIN_EMAIL/PASSWORD and
 * E2E_STUB_PROVIDER_URL (e2e/support/provider-stub.mjs) with an API running the `local` or `api`
 * role against Compose PostgreSQL/RabbitMQ/SeaweedFS.
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... pnpm exec playwright test --grep '@phase-8'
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
  await expect(page.getByRole('link', { name: 'Automation', exact: true })).toBeVisible({
    timeout: 15_000,
  });
}

async function apiCall(
  page: Page,
  path: string,
  method: string,
  body?: unknown,
): Promise<{ status: number; body: unknown }> {
  return page.evaluate(
    async ({ path, method, body }) => {
      const workspaceId = window.localStorage.getItem('yippilo-studio-ui.activeWorkspaceId');
      await fetch('/api/v1/auth/session', { credentials: 'include' });
      const xsrf = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        ?.split('=')[1];
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': decodeURIComponent(xsrf ?? ''),
      };
      if (workspaceId) headers['X-Workspace-Id'] = workspaceId;
      const response = await fetch(path, {
        method,
        credentials: 'include',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      let parsed: unknown = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = null;
      }
      return { status: response.status, body: parsed };
    },
    { path, method, body },
  );
}

/** Seeds a content series through the API so the automation has a valid series to schedule. */
async function seedSeries(page: Page, runId: string): Promise<{ seriesId: string; name: string }> {
  const workspaceId = await page.evaluate(() =>
    window.localStorage.getItem('yippilo-studio-ui.activeWorkspaceId'),
  );
  const projects = await apiCall(page, `/api/v1/workspaces/${workspaceId}/projects`, 'GET');
  const projectList = Array.isArray(projects.body)
    ? (projects.body as Array<Record<string, unknown>>)
    : [];
  const projectId = String(projectList[0]?.id ?? '');
  const name = `E2E Automation Series ${runId}`;
  const created = await apiCall(page, '/api/v1/series', 'POST', {
    projectId,
    name,
    nicheName: 'E2E',
    language: 'English',
    tone: 'Conversational',
    audience: 'E2E audience',
    targetDurationSeconds: 30,
    aspectRatio: '9:16',
    visualStyle: 'Cinematic',
    narrationVoice: 'Serena',
    approvalMode: 'REVIEW_BEFORE_PUBLISH',
  });
  if (created.status >= 400) throw new Error(`series create failed: ${JSON.stringify(created)}`);
  return { seriesId: String((created.body as Record<string, unknown>).id ?? ''), name };
}

test.describe('@phase-8 @http-phase8 HTTP automation flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode automation flows against a running stack',
  );

  test('unauthenticated automation and notification access is denied with problem+json', async ({
    request,
  }) => {
    const automation = await request.get(`${baseUrl}/api/v1/automation/configurations`);
    expect(automation.status()).toBe(401);
    expect(automation.headers()['content-type'] ?? '').toContain('application/problem+json');
    const notifications = await request.get(`${baseUrl}/api/v1/notifications`);
    expect(notifications.status()).toBe(401);
  });

  test('configures automation, stops at the approval gate, pauses, resumes and deletes', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      !process.env.E2E_STUB_PROVIDER_URL,
      'Set E2E_STUB_PROVIDER_URL (stub provider + local-models loopback API) to run the workflow',
    );
    await signIn(page, adminEmail, adminPassword);
    await expect(page.getByLabel('Workspace', { exact: true })).not.toHaveValue('');
    const setup = await configureStubModelRoute(page, process.env.E2E_STUB_PROVIDER_URL ?? '');
    expect(setup.ok, JSON.stringify(setup.detail)).toBe(true);

    const runId = String(Date.now());
    const { seriesId, name } = await seedSeries(page, runId);

    await page.getByRole('link', { name: 'Automation', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Automation engine' })).toBeVisible();
    await expect(page.getByLabel('Series', { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Series', { exact: true }).selectOption(seriesId);
    await page.getByLabel('Frequency').selectOption('DAILY');
    await page.getByLabel('Timezone').fill('UTC');
    await page.getByRole('button', { name: 'Create automation' }).click();
    await expect(page.getByRole('status')).toContainText('Automation created.', {
      timeout: 15_000,
    });

    const configRow = page.locator('tr', { hasText: name }).first();
    await expect(configRow).toBeVisible();
    await expect(configRow.getByText('Active')).toBeVisible();
    await expect(configRow.getByText('Daily 09:00 (UTC)')).toBeVisible();

    // Manual script approval stops the workflow with a persisted, readable note.
    await configRow.getByRole('button', { name: 'Run now' }).click();
    await expect(page.getByRole('status')).toContainText(
      'Run finished: SUCCEEDED at SCRIPT_APPROVAL.',
      { timeout: 60_000 },
    );
    const runRow = page.locator('tr', { hasText: 'SCRIPT_APPROVAL' }).first();
    await expect(runRow).toBeVisible();
    await expect(runRow.getByText('Awaiting manual script approval')).toBeVisible();

    // Reload read-back: configuration and run history survive a refresh.
    await page.reload();
    await expect(page.getByRole('link', { name: 'Automation', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('link', { name: 'Automation', exact: true }).click();
    const reloadedRow = page.locator('tr', { hasText: name }).first();
    await expect(reloadedRow).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('tr', { hasText: 'SCRIPT_APPROVAL' }).first()).toBeVisible();

    // Pause → run-now disabled; state persists across a refresh; resume re-enables scheduling.
    await reloadedRow.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('status')).toContainText('Automation paused.', {
      timeout: 15_000,
    });
    await expect(reloadedRow.getByText('Paused').first()).toBeVisible();
    await expect(reloadedRow.getByRole('button', { name: 'Run now' })).toBeDisabled();

    await page.reload();
    await page.getByRole('link', { name: 'Automation', exact: true }).click();
    const pausedRow = page.locator('tr', { hasText: name }).first();
    await expect(pausedRow.getByText('Paused').first()).toBeVisible({ timeout: 15_000 });
    await expect(pausedRow.getByText('Paused from the automation screen.')).toBeVisible();

    await pausedRow.getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByRole('status')).toContainText('Automation resumed.', {
      timeout: 15_000,
    });
    await expect(pausedRow.getByText('Active').first()).toBeVisible();

    // Delete with confirmation, then clean up the seeded series and stub credential.
    await pausedRow.getByRole('button', { name: 'Delete' }).click();
    await pausedRow.getByRole('button', { name: 'Confirm delete' }).click();
    await expect(page.getByRole('status')).toContainText('Automation deleted.', {
      timeout: 15_000,
    });
    const removedSeries = await apiCall(page, `/api/v1/series/${seriesId}`, 'DELETE');
    expect(removedSeries.status).toBe(204);
    if (setup.credentialId) {
      const removed = await apiCall(
        page,
        `/api/v1/providers/credentials/${setup.credentialId}`,
        'DELETE',
      );
      expect([204, 404]).toContain(removed.status);
    }
  });
});

