import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 4 / T033 HTTP-mode content studio flows against a running local stack:
 *
 *   login → configure stub provider/model route → create series (reload read-back) →
 *   generate/select topic → generate script → edit/snapshot/rewrite → approve (reload read-back) →
 *   delete series with explicit confirmation.
 *
 * Requirements:
 *  - E2E_BASE_URL points at the SPA (Compose frontend or Vite with VITE_API_MODE=http)
 *  - E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD match the backend bootstrap administrator
 *  - E2E_STUB_PROVIDER_URL — a local OpenAI-compatible stub (e2e/support/provider-stub.mjs)
 *    reachable from the API process; the API stack must allow loopback provider endpoints.
 *    Generation flows are skipped explicitly when it is not provided.
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... pnpm test:e2e -- --grep '@phase-4'
 */
const baseUrl = process.env.E2E_BASE_URL;
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@yippilo.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '';
const stubProviderUrl = process.env.E2E_STUB_PROVIDER_URL;

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('link', { name: 'Series', exact: true })).toBeVisible({ timeout: 15_000 });
}

async function configureStubModelRoute(page: Page): Promise<{
  ok: boolean;
  detail?: unknown;
  providerId?: string;
  credentialId?: string;
  credentialName?: string;
}> {
  return page.evaluate(async (stubUrl) => {
    type ApiResult = { status: number; body: unknown };
    const workspaceId = window.localStorage.getItem('yippilo-studio-ui.activeWorkspaceId');
    const call = async (path: string, method: string, body?: unknown): Promise<ApiResult> => {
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
    };
    const asRecord = (value: unknown): Record<string, unknown> =>
      value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
    const waitForJob = async (jobId: string): Promise<ApiResult> => {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const job = await call(`/api/v1/jobs/${jobId}`, 'GET');
        const status = String(asRecord(job.body).status ?? '');
        if (status === 'SUCCEEDED' || status === 'FAILED') return job;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      return { status: 408, body: { error: 'job did not finish in time' } };
    };

    const providersResult = await call('/api/v1/providers', 'GET');
    const providers = Array.isArray(providersResult.body)
      ? (providersResult.body as Array<Record<string, unknown>>)
      : [];
    let existing = providers.find((provider) => provider.providerCode === 'openai_compatible');
    if (!existing) {
      // The provider catalog is shared by every workspace; another workspace may have registered
      // the custom endpoint already (a custom provider holds one global base URL), in which case
      // registering a second one is rejected and the existing catalog entry is reused.
      const created = await call('/api/v1/providers', 'POST', {
        providerCode: 'openai_compatible',
        providerName: 'Stub OpenAI-compatible',
        vendor: 'E2E',
        baseUrl: stubUrl,
        capabilities: ['TEXT', 'IMAGE'],
      });
      if (created.status >= 400 && created.status !== 409) return { ok: false, detail: created };
      const refreshed = await call('/api/v1/providers', 'GET');
      const list = Array.isArray(refreshed.body)
        ? (refreshed.body as Array<Record<string, unknown>>)
        : [];
      existing = list.find((provider) => provider.providerCode === 'openai_compatible');
      if (!existing) return { ok: false, detail: created };
    }
    const providerId = String(existing.id ?? '');
    const updated = await call(`/api/v1/providers/${providerId}`, 'PATCH', {
      baseUrl: stubUrl,
      enabled: true,
    });
    if (updated.status >= 400) return { ok: false, detail: updated };
    const stamp = Date.now();
    const credentialName = `e2e-content-${stamp}`;
    const credential = await call('/api/v1/providers/credentials', 'POST', {
      providerId,
      credentialName,
      billingMode: 'BYOK',
      apiKey: `sk-stub-content-${stamp}`,
    });
    if (credential.status >= 400) return { ok: false, detail: credential };
    const credentialId = String(asRecord(credential.body).id ?? '');
    const validation = await call(
      `/api/v1/providers/credentials/${credentialId}/validate`,
      'POST',
    );
    if (validation.status >= 400) return { ok: false, detail: validation };
    const discovery = await call(`/api/v1/providers/${providerId}/models/discover`, 'POST');
    if (discovery.status >= 400) return { ok: false, detail: discovery };
    const discoveryBody = asRecord(discovery.body);
    const models = Array.isArray(discoveryBody.models)
      ? (discoveryBody.models as Array<Record<string, unknown>>)
      : [];
    const model =
      models.find((item) => item.externalModelId === 'gpt-4o-mini') ??
      models.find((item) => item.modelType === 'TEXT') ??
      models[0];
    if (!model) return { ok: false, detail: discovery };
    for (const task of ['TOPIC_IDEATION', 'SCRIPT_GENERATION']) {
      const routed = await call('/api/v1/models/task-mapping', 'PUT', {
        task,
        modelId: model.id,
        fallbackModelId: null,
        timeoutSeconds: 30,
        maxRetries: 0,
      });
      if (routed.status >= 400) return { ok: false, detail: routed };
    }
    return {
      ok: true,
      providerId,
      credentialName,
      credentialId,
    };
  }, stubProviderUrl ?? '');
}

test.describe('@phase-4 @http-phase4 HTTP content studio flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode content flows against a running stack',
  );

  test('unauthenticated content access is denied with problem+json', async ({ request }) => {
    const response = await request.get(`${baseUrl}/api/v1/series`);
    expect(response.status()).toBe(401);
    expect(response.headers()['content-type'] ?? '').toContain('application/problem+json');
  });

  test('creates a series, generates content, edits/versions/approves and persists across reload', async ({
    page,
  }) => {
    test.skip(
      !stubProviderUrl,
      'Set E2E_STUB_PROVIDER_URL to run provider-routed content generation flows',
    );
    await signIn(page, adminEmail, adminPassword);
    await expect(page.getByLabel('Workspace', { exact: true })).not.toHaveValue('');
    const setup = await configureStubModelRoute(page);
    expect(setup.ok, JSON.stringify(setup.detail)).toBe(true);

    const stamp = Date.now();
    const seriesName = `E2E Series ${stamp}`;
    await page.getByRole('link', { name: 'Series', exact: true }).click();
    await expect(page.getByText('New content series')).toBeVisible();
    await page.getByLabel('Series name').fill(seriesName);
    await page.getByRole('button', { name: 'Create series' }).click();
    await expect(page.getByRole('status')).toContainText(`Created series “${seriesName}”.`, {
      timeout: 15_000,
    });
    await expect(page.getByRole('heading', { name: seriesName })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('link', { name: 'Series', exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Series', exact: true }).click();
    await expect(page.getByRole('heading', { name: seriesName })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('link', { name: 'Script Studio' }).click();
    await page.getByLabel('Series', { exact: true }).selectOption({ label: seriesName });
    await expect(page.getByRole('button', { name: 'Generate topics' })).toBeEnabled({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: 'Generate topics' }).click();
    await expect(page.getByRole('status')).toContainText('Topics job SUCCEEDED', {
      timeout: 20_000,
    });
    const alphaButton = page.getByRole('button', { name: /^E2E Topic .* alpha/ });
    await expect(alphaButton).toBeVisible({ timeout: 15_000 });

    await alphaButton.click();
    await expect(page.getByRole('status')).toContainText('Topic selected', { timeout: 15_000 });
    await page
      .getByRole('button', { name: /Generate script for E2E Topic .* alpha/ })
      .click();
    await expect(page.getByRole('status')).toContainText('Script job SUCCEEDED', {
      timeout: 20_000,
    });

    const editor = page.getByLabel('Script body');
    await expect(editor).toHaveValue(/E2E hook line for the script/, { timeout: 15_000 });
    await editor.fill(
      '[HOOK]\nEdited hook from E2E.\n\n[SCENE 1]\nEdited scene narration from the browser test.',
    );
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('status')).toContainText('Script saved', { timeout: 15_000 });

    await page.getByLabel('Version note').fill('E2E snapshot');
    await page.getByRole('button', { name: 'Snapshot version' }).click();
    await expect(page.getByRole('status')).toContainText('Saved v2 (E2E snapshot).', {
      timeout: 15_000,
    });
    await expect(page.getByText('v2', { exact: true }).first()).toBeVisible();

    await page.getByRole('button', { name: 'AI rewrite' }).click();
    await expect(page.getByRole('status')).toContainText('AI rewrite applied', {
      timeout: 20_000,
    });
    await expect(editor).toHaveValue(/Rewritten hook: the hidden line item nobody mentions\./);

    await page.getByRole('button', { name: 'Approve script' }).click();
    await expect(page.getByRole('status')).toContainText('Script approved', { timeout: 15_000 });
    await expect(page.getByText('Approved — immutable until rejected')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('link', { name: 'Series', exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Script Studio' }).click();
    await page.getByLabel('Series', { exact: true }).selectOption({ label: seriesName });
    await expect(page.getByLabel('Script body')).toHaveValue(/Rewritten hook/, {
      timeout: 15_000,
    });
    await expect(page.getByText('Approved — immutable until rejected')).toBeVisible();

    // Cleanup: delete the series through the explicit two-step confirmation.
    await page.getByRole('link', { name: 'Series', exact: true }).click();
    await expect(page.getByRole('heading', { name: seriesName })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: `Delete ${seriesName}` }).click();
    await page.getByRole('button', { name: `Confirm delete ${seriesName}` }).click();
    await expect(page.getByRole('status')).toContainText(`Deleted series “${seriesName}”.`, {
      timeout: 15_000,
    });

    // Cleanup: remove this run's credential and clear the temporary task routing so the shared
    // custom-endpoint provider stays free of credentials and routes from other workspaces.
    await cleanupStubRoute(page, {
      credentialId: setup.credentialId ?? '',
      credentialName: setup.credentialName ?? '',
    });
  });
});

async function cleanupStubRoute(
  page: Page,
  handles: { credentialId: string; credentialName: string },
) {
  await page.evaluate(
    async ({ credentialId }) => {
      type ApiResult = { status: number; body: unknown };
      const workspaceId = window.localStorage.getItem('yippilo-studio-ui.activeWorkspaceId');
      const call = async (path: string, method: string, body?: unknown): Promise<ApiResult> => {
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
      };
      const mappingsResult = await call('/api/v1/models/task-mapping', 'GET');
      const mappings = Array.isArray(mappingsResult.body)
        ? (mappingsResult.body as Array<Record<string, unknown>>)
        : [];
      for (const mapping of mappings) {
        if (mapping.modelId) {
          await call('/api/v1/models/task-mapping', 'PUT', {
            task: mapping.task,
            modelId: null,
            fallbackModelId: null,
            timeoutSeconds: mapping.timeoutSeconds,
            maxRetries: mapping.maxRetries,
          });
        }
      }
      await call(`/api/v1/providers/credentials/${credentialId}`, 'DELETE');
    },
    { credentialId: handles.credentialId },
  );
  await waitForCredentialPresence(page, handles.credentialName, false);
}

async function waitForCredentialPresence(page: Page, credentialName: string, expected: boolean) {
  await expect
    .poll(
      async () => {
        const response = await page.request.get('/api/v1/providers/credentials');
        const credentials = (await response.json()) as Array<{ credentialName: string }>;
        return credentials.some((credential) => credential.credentialName === credentialName);
      },
      { timeout: 15_000 },
    )
    .toBe(expected);
}
