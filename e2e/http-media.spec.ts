import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 5 / T041 HTTP-mode media library flows against a running local stack:
 *
 *   login → configure stub provider + IMAGE_GENERATION route → open Media library →
 *   upload PNG (reload read-back) → generate image (persisted job) → verify provenance →
 *   follow the signed download redirect → delete with explicit confirmation → reload check.
 *
 * Requirements:
 *  - E2E_BASE_URL points at the SPA (Compose frontend or Vite with VITE_API_MODE=http)
 *  - E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD match the backend bootstrap administrator
 *  - E2E_STUB_PROVIDER_URL — a local OpenAI-compatible stub (e2e/support/provider-stub.mjs)
 *    reachable from the API process; the API stack must allow loopback provider endpoints.
 *  - The API must reach SeaweedFS S3 and STORAGE_PUBLIC_ENDPOINT must be reachable from this host
 *    so the presigned download URL can be verified.
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... E2E_STUB_PROVIDER_URL=... \
 *      pnpm exec playwright test --grep '@phase-5'
 */
const baseUrl = process.env.E2E_BASE_URL;
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@yippilo.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '';
const stubProviderUrl = process.env.E2E_STUB_PROVIDER_URL;

const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('link', { name: 'Media library' })).toBeVisible({
    timeout: 15_000,
  });
}

async function workspaceHeader(page: Page): Promise<Record<string, string>> {
  const workspaceId = await page.evaluate(() =>
    window.localStorage.getItem('yippilo-studio-ui.activeWorkspaceId'),
  );
  return workspaceId ? { 'X-Workspace-Id': workspaceId } : {};
}

async function configureImageRoute(page: Page): Promise<{
  ok: boolean;
  detail?: unknown;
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

    const providersResult = await call('/api/v1/providers', 'GET');
    const providers = Array.isArray(providersResult.body)
      ? (providersResult.body as Array<Record<string, unknown>>)
      : [];
    let existing = providers.find((provider) => provider.providerCode === 'openai_compatible');
    if (!existing) {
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
    const credentialName = `e2e-media-${stamp}`;
    const credential = await call('/api/v1/providers/credentials', 'POST', {
      providerId,
      credentialName,
      billingMode: 'BYOK',
      apiKey: `sk-stub-media-${stamp}`,
    });
    if (credential.status >= 400) return { ok: false, detail: credential };
    const credentialId = String(asRecord(credential.body).id ?? '');
    const validation = await call(`/api/v1/providers/credentials/${credentialId}/validate`, 'POST');
    if (validation.status >= 400) return { ok: false, detail: validation };
    const discovery = await call(`/api/v1/providers/${providerId}/models/discover`, 'POST');
    if (discovery.status >= 400) return { ok: false, detail: discovery };
    const discoveryBody = asRecord(discovery.body);
    const models = Array.isArray(discoveryBody.models)
      ? (discoveryBody.models as Array<Record<string, unknown>>)
      : [];
    const model =
      models.find((item) => item.externalModelId === 'dall-e-3') ??
      models.find((item) => item.modelType === 'IMAGE');
    if (!model) return { ok: false, detail: discovery };
    const routed = await call('/api/v1/models/task-mapping', 'PUT', {
      task: 'IMAGE_GENERATION',
      modelId: model.id,
      fallbackModelId: null,
      timeoutSeconds: 30,
      maxRetries: 0,
    });
    if (routed.status >= 400) return { ok: false, detail: routed };
    return { ok: true, credentialId, credentialName };
  }, stubProviderUrl ?? '');
}

test.describe('@phase-5 @http-phase5 HTTP media library flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode media flows against a running stack',
  );

  test('unauthenticated media access is denied with problem+json', async ({ request }) => {
    const response = await request.get(`${baseUrl}/api/v1/media`);
    expect(response.status()).toBe(401);
    expect(response.headers()['content-type'] ?? '').toContain('application/problem+json');
  });

  test('uploads, generates, downloads and deletes media with persisted read-back', async ({
    page,
  }) => {
    test.skip(
      !stubProviderUrl,
      'Set E2E_STUB_PROVIDER_URL to run provider-routed media generation flows',
    );
    await signIn(page, adminEmail, adminPassword);
    await expect(page.getByLabel('Workspace', { exact: true })).not.toHaveValue('');
    const setup = await configureImageRoute(page);
    expect(setup.ok, JSON.stringify(setup.detail)).toBe(true);

    const stamp = Date.now();
    const uploadLabel = `E2E still ${stamp}`;
    await page.getByRole('link', { name: 'Media library' }).click();
    await expect(page.getByRole('heading', { name: 'Media library' })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByLabel('Media file').setInputFiles({
      name: 'e2e-still.png',
      mimeType: 'image/png',
      buffer: PNG_BYTES,
    });
    await page.getByLabel('Media label').fill(uploadLabel);
    await page.getByLabel('License').fill('CC0-1.0');
    await page.getByLabel('Attribution').fill('E2E fixture');
    await page.getByRole('button', { name: 'Upload media' }).click();
    await expect(page.getByRole('status')).toContainText(`Uploaded “${uploadLabel}”.`, {
      timeout: 15_000,
    });
    await expect(page.getByRole('heading', { name: uploadLabel })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('link', { name: 'Media library' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('link', { name: 'Media library' }).click();
    await expect(page.getByRole('heading', { name: uploadLabel })).toBeVisible({
      timeout: 15_000,
    });

    const headers = await workspaceHeader(page);
    const listed = await page.request.get(
      `/api/v1/media?q=${encodeURIComponent(uploadLabel)}`,
      { headers },
    );
    expect(listed.status()).toBe(200);
    const uploadAsset = (
      (await listed.json()) as { items: Array<Record<string, unknown>> }
    ).items.find((asset) => asset.label === uploadLabel);
    expect(uploadAsset?.source).toBe('UPLOAD');
    expect(String(uploadAsset?.provenance)).toContain('license: CC0-1.0');
    const uploadId = String(uploadAsset?.id ?? '');
    const redirect = await page.request.get(`/api/v1/media/${uploadId}/download`, {
      headers,
      maxRedirects: 0,
    });
    expect(redirect.status()).toBe(302);
    const signedUrl = redirect.headers()['location'] ?? '';
    expect(signedUrl).toContain('X-Amz-Signature=');
    const downloaded = await page.request.get(signedUrl);
    expect(downloaded.status()).toBe(200);
    expect((await downloaded.body()).equals(PNG_BYTES)).toBe(true);

    const prompt = `E2E cinematic skyline ${stamp}`;
    await page.getByLabel('Image prompt').fill(prompt);
    await page.getByRole('button', { name: 'Generate image' }).click();
    await expect(page.getByRole('status')).toContainText('Image generated.', {
      timeout: 30_000,
    });
    await expect(page.getByText('Job IMAGE_GENERATION')).toBeVisible();
    const generatedLabel = `Image: ${prompt}`;
    await expect(page.getByRole('heading', { name: generatedLabel })).toBeVisible({
      timeout: 15_000,
    });

    const generatedList = await page.request.get(
      `/api/v1/media?kind=IMAGE&q=${encodeURIComponent(prompt)}`,
      { headers },
    );
    const generatedAsset = (
      (await generatedList.json()) as { items: Array<Record<string, unknown>> }
    ).items.find((asset) => asset.label === generatedLabel);
    expect(generatedAsset?.source).toBe('AI');
    expect(String(generatedAsset?.provenance)).toContain('Generated image');
    expect(String(generatedAsset?.provenance)).toContain('source: AI');
    expect(Number(generatedAsset?.costUsd)).toBeGreaterThanOrEqual(0);
    const generatedId = String(generatedAsset?.id ?? '');

    await page.getByRole('button', { name: `Versions for ${generatedLabel}` }).click();
    await expect(page.getByText('Version history')).toBeVisible();
    await expect(page.getByText(/Generated image; source: AI/).first()).toBeVisible();

    await page.getByRole('button', { name: `Regenerate ${generatedLabel}` }).click();
    await expect(page.getByRole('status')).toContainText(`Regenerated “${generatedLabel}”.`, {
      timeout: 30_000,
    });
    const versionsResponse = await page.request.get(
      `/api/v1/media/${generatedId}/versions`,
      { headers },
    );
    const versions = (await versionsResponse.json()) as Array<Record<string, unknown>>;
    expect(versions.length).toBe(2);
    expect(versions[0].version).toBe(2);

    for (const label of [generatedLabel, uploadLabel]) {
      await page.getByRole('button', { name: `Delete ${label}` }).click();
      await page.getByRole('button', { name: `Confirm delete ${label}` }).click();
      await expect(page.getByRole('status')).toContainText(`Deleted “${label}”.`, {
        timeout: 15_000,
      });
    }
    await page.reload();
    await expect(page.getByRole('link', { name: 'Media library' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('link', { name: 'Media library' }).click();
    await expect(page.getByRole('heading', { name: uploadLabel })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: generatedLabel })).toHaveCount(0);

    await cleanupImageRoute(page, {
      credentialId: setup.credentialId ?? '',
      credentialName: setup.credentialName ?? '',
    });
  });
});

async function cleanupImageRoute(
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
        if (mapping.task === 'IMAGE_GENERATION' && mapping.modelId) {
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
  await expect
    .poll(
      async () => {
        const headers = await workspaceHeader(page);
        const response = await page.request.get('/api/v1/providers/credentials', { headers });
        const credentials = (await response.json()) as Array<{ credentialName: string }>;
        return credentials.some((credential) => credential.credentialName === handles.credentialName);
      },
      { timeout: 15_000 },
    )
    .toBe(false);
}
