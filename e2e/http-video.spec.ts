import { expect, test, type Page } from '@playwright/test';
import { configureStubModelRoute } from './support/stub-provider-setup';

/**
 * Phase 6 / T049 HTTP-mode video flows against a running local stack:
 *
 *   login → seed an approved script + uploaded image via the API → Video library →
 *   create project from the approved script → open editor → assign the image to scene 1 →
 *   edit duration/subtitle/motion → save → render → wait for the worker job → preview/download →
 *   render history visible → reload read-back → delete project with confirmation.
 *
 * Requirements:
 *  - E2E_BASE_URL points at the SPA (Vite `VITE_API_MODE=http` or the Compose frontend)
 *  - E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD match the backend bootstrap administrator
 *  - The API process must consume render jobs: run the jar with SPRING_PROFILES_ACTIVE=local
 *    (API + worker in one JVM) or a worker container with FFmpeg available, plus the Compose
 *    PostgreSQL/RabbitMQ/SeaweedFS dependencies. Host FFmpeg is required for the test fixture clip.
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... pnpm exec playwright test --grep '@phase-6'
 */
const baseUrl = process.env.E2E_BASE_URL;
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@yippilo.local';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? '';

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
  await expect(page.getByRole('link', { name: 'Video library' })).toBeVisible({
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

/**
 * Seeds a minimal approved content chain through the API: series → topic → script → approve.
 * The stub provider is not needed here (no paid call): a script can be created only through
 * generation, so the test uses the same stub route helper as the Phase 4/5 specs when present.
 */
async function seedApprovedScript(page: Page, runId: string): Promise<string> {
  const workspaceId = await page.evaluate(() =>
    window.localStorage.getItem('yippilo-studio-ui.activeWorkspaceId'),
  );
  const projects = await apiCall(page, `/api/v1/workspaces/${workspaceId}/projects`, 'GET');
  const projectList = Array.isArray(projects.body)
    ? (projects.body as Array<Record<string, unknown>>)
    : [];
  const projectId = String(projectList[0]?.id ?? '');
  const series = await apiCall(page, '/api/v1/series', 'POST', {
    projectId,
    name: `E2E Video Series ${runId}`,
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
  if (series.status >= 400) throw new Error(`series create failed: ${JSON.stringify(series)}`);
  const seriesId = String((series.body as Record<string, unknown>).id ?? '');
  const topic = await apiCall(page, '/api/v1/topics/generate', 'POST', {
    seriesId,
    count: 1,
    idempotencyKey: `e2e-video-topic-${runId}`,
  });
  if (topic.status >= 400) throw new Error(`topic generate failed: ${JSON.stringify(topic)}`);
  const topicJob = await waitForJob(page, String((topic.body as Record<string, unknown>).id ?? ''));
  if (String((topicJob.body as Record<string, unknown>).status) !== 'SUCCEEDED') {
    throw new Error(`topic job failed: ${JSON.stringify(topicJob)}`);
  }
  const topics = await apiCall(page, `/api/v1/topics?seriesId=${seriesId}`, 'GET');
  const topicId = String(
    ((topics.body as Array<Record<string, unknown>>)[0] ?? {}).id ?? '',
  );
  const script = await apiCall(page, '/api/v1/scripts/generate', 'POST', {
    topicId,
    idempotencyKey: `e2e-video-script-${runId}`,
  });
  if (script.status >= 400) throw new Error(`script generate failed: ${JSON.stringify(script)}`);
  const scriptJob = await waitForJob(
    page,
    String((script.body as Record<string, unknown>).id ?? ''),
  );
  if (String((scriptJob.body as Record<string, unknown>).status) !== 'SUCCEEDED') {
    throw new Error(`script job failed: ${JSON.stringify(scriptJob)}`);
  }
  const scriptId = String((scriptJob.body as Record<string, unknown>).entityId ?? '');
  const approved = await apiCall(page, `/api/v1/scripts/${scriptId}/approve`, 'POST');
  if (approved.status >= 400) throw new Error(`approve failed: ${JSON.stringify(approved)}`);
  return scriptId;
}

async function waitForJob(
  page: Page,
  jobId: string,
): Promise<{ status: number; body: unknown }> {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const job = await apiCall(page, `/api/v1/jobs/${jobId}`, 'GET');
    const status = String((job.body as Record<string, unknown>).status ?? '');
    if (status === 'SUCCEEDED' || status === 'FAILED') return job;
    await page.waitForTimeout(500);
  }
  return { status: 408, body: { error: 'job did not finish in time' } };
}

async function uploadImage(page: Page, label: string): Promise<string> {
  const workspaceId = await page.evaluate(() =>
    window.localStorage.getItem('yippilo-studio-ui.activeWorkspaceId'),
  );
  return page.evaluate(
    async ({ workspaceId, label, pngBase64 }) => {
      await fetch('/api/v1/auth/session', { credentials: 'include' });
      const xsrf = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        ?.split('=')[1];
      const bytes = Uint8Array.from(atob(pngBase64), (char) => char.charCodeAt(0));
      const form = new FormData();
      form.append('file', new File([bytes], 'e2e-scene.png', { type: 'image/png' }));
      form.append('label', label);
      const response = await fetch('/api/v1/media/upload', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-XSRF-TOKEN': decodeURIComponent(xsrf ?? '') },
        body: form,
      });
      const payload = (await response.json()) as Record<string, unknown>;
      if (!response.ok) throw new Error(`upload failed: ${JSON.stringify(payload)}`);
      return String(payload.id ?? '');
    },
    { workspaceId, label, pngBase64: PNG_BYTES.toString('base64') },
  );
}

test.describe('@phase-6 @http-phase6 HTTP video project flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode video flows against a running stack',
  );

  test('unauthenticated video access is denied with problem+json', async ({ request }) => {
    const response = await request.get(`${baseUrl}/api/v1/videos`);
    expect(response.status()).toBe(401);
    expect(response.headers()['content-type'] ?? '').toContain('application/problem+json');
  });

  test('creates a project from an approved script, edits, renders and downloads the MP4', async ({
    page,
  }) => {
    test.skip(
      !process.env.E2E_STUB_PROVIDER_URL,
      'Set E2E_STUB_PROVIDER_URL (stub provider + local-models loopback API) to seed an approved script',
    );
    await signIn(page, adminEmail, adminPassword);
    await expect(page.getByLabel('Workspace', { exact: true })).not.toHaveValue('');
    const setup = await configureStubModelRoute(
      page,
      process.env.E2E_STUB_PROVIDER_URL ?? '',
    );
    expect(setup.ok, JSON.stringify(setup.detail)).toBe(true);

    // Seed an approved script through the API without relying on another E2E test's state.
    const runId = String(Date.now());
    const scriptId = await seedApprovedScript(page, runId);
    const imageLabel = `E2E Scene Image ${runId}`;
    await uploadImage(page, imageLabel);

    await page.getByRole('link', { name: 'Video library' }).click();
    await expect(page.getByRole('heading', { name: 'Video library' })).toBeVisible();
    const projectTitle = `E2E Video ${runId}`;
    await page.getByLabel('Approved script').selectOption(scriptId);
    await page.getByLabel('Video title').fill(projectTitle);
    await page.getByRole('button', { name: 'Create video' }).click();
    await expect(page.getByRole('status')).toContainText(`Created video project “${projectTitle}”.`, {
      timeout: 15_000,
    });
    await expect(page.getByRole('heading', { name: projectTitle })).toBeVisible();

    // Reload read-back: the project is persisted.
    await page.reload();
    await expect(page.getByRole('link', { name: 'Video library' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('link', { name: 'Video library' }).click();
    await expect(page.getByRole('heading', { name: projectTitle })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('link', { name: `Open editor ${projectTitle}` }).click();
    await expect(page.getByRole('heading', { name: projectTitle })).toBeVisible();
    await page.getByRole('button', { name: 'Select scene 1' }).click();
    await page.getByLabel('Scene duration').fill('1.5');
    await page.getByLabel('Scene subtitle').fill('E2E subtitle');
    await page.getByRole('button', { name: 'Save scene' }).click();
    await expect(page.getByRole('status')).toContainText('Scene saved.', { timeout: 15_000 });

    // Every script-derived scene needs a visual asset before the render request can be queued.
    const sceneButtons = page.locator('button[aria-label^="Select scene "]');
    const sceneCount = await sceneButtons.count();
    for (let index = 0; index < sceneCount; index += 1) {
      await sceneButtons.nth(index).click();
      await page.getByRole('button', { name: `Use asset ${imageLabel}` }).click();
      await expect(page.getByRole('status')).toContainText(
        `Scene asset set to “${imageLabel}”.`,
        { timeout: 15_000 },
      );
    }

    // Render and wait for the worker job (persisted progress + project refresh).
    await page.getByLabel('Render quality').selectOption('DRAFT');
    await page.getByRole('button', { name: 'Render video' }).click();
    await expect(page.getByRole('status')).toContainText('Render finished.', { timeout: 90_000 });
    const preview = page.getByLabel('Video preview');
    await expect(preview).toBeVisible();
    expect(await preview.getAttribute('src')).toContain(`/api/v1/videos/`);
    await expect(page.getByRole('link', { name: 'Download MP4' })).toBeVisible();
    await expect(page.getByText(/Render v1 · 1080p · DRAFT/)).toBeVisible();

    // Download returns a real MP4 (ftyp box).
    const downloadHref = await page.getByRole('link', { name: 'Download MP4' }).getAttribute('href');
    const download = await page.request.get(downloadHref ?? '');
    expect(download.status()).toBe(200);
    expect(download.headers()['content-type'] ?? '').toContain('video/mp4');
    const bytes = await download.body();
    expect(bytes.length).toBeGreaterThan(5000);
    expect(bytes.subarray(4, 8).toString('latin1')).toBe('ftyp');

    // Project is READY with render history after reload.
    await page.reload();
    await expect(page.getByRole('link', { name: 'Video library' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('link', { name: 'Video library' }).click();
    await expect(page.getByRole('heading', { name: projectTitle })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('Latest render v1: SUCCEEDED').first()).toBeVisible();
    await page.getByRole('button', { name: `Delete ${projectTitle}` }).click();
    await page.getByRole('button', { name: `Confirm delete ${projectTitle}` }).click();
    await expect(page.getByRole('status')).toContainText(
      `Deleted video project “${projectTitle}”.`,
      { timeout: 15_000 },
    );
    await page.getByRole('link', { name: 'Series', exact: true }).click();
    await expect(page.getByRole('heading', { name: `E2E Video Series ${runId}` })).toBeVisible();
    await page.getByRole('button', { name: `Delete E2E Video Series ${runId}` }).click();
    await page.getByRole('button', { name: `Confirm delete E2E Video Series ${runId}` }).click();
    await expect(page.getByRole('status')).toContainText(
      `Deleted series “E2E Video Series ${runId}”.`,
      { timeout: 15_000 },
    );
    if (setup.credentialId) {
      const removed = await apiCall(
        page,
        `/api/v1/providers/credentials/${setup.credentialId}`,
        'DELETE',
      );
      if (removed.status >= 400) {
        throw new Error(`stub credential cleanup failed: ${JSON.stringify(removed)}`);
      }
    }
  });
});


