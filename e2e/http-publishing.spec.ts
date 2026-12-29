import { expect, test, type Page } from '@playwright/test';
import { configureStubModelRoute } from './support/stub-provider-setup';

/**
 * Phase 7 / T058 HTTP-mode social publishing flow against a running local stack:
 *
 *   login → seed an approved script + uploaded image + rendered video via the API →
 *   Social accounts → save media delivery (ADMIN) → Connect YouTube through the stub OAuth
 *   consent redirect → reload read-back → Publishing calendar → schedule (approval required) →
 *   approve → publish now → external post id recorded → attempts visible → reload read-back →
 *   delete the video project (cascades the job) and the seeded series.
 *
 * Requirements:
 *  - E2E_BASE_URL points at the SPA (Vite `VITE_API_MODE=http` or the Compose frontend)
 *  - E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD match the backend bootstrap administrator
 *  - E2E_STUB_PROVIDER_URL points at `e2e/support/provider-stub.mjs`, which also serves the
 *    Google OAuth consent/token, YouTube channel/upload and statistics endpoints
 *  - The API runs with the stub social endpoints, for example:
 *      YIPPILO_SOCIAL_GOOGLE_CLIENT_ID=e2e YIPPILO_SOCIAL_GOOGLE_CLIENT_SECRET=e2e \
 *      YIPPILO_SOCIAL_GOOGLE_AUTH_BASE_URL=http://127.0.0.1:9999/google-auth \
 *      YIPPILO_SOCIAL_GOOGLE_TOKEN_BASE_URL=http://127.0.0.1:9999/google-token \
 *      YIPPILO_SOCIAL_GOOGLE_API_BASE_URL=http://127.0.0.1:9999/google-api \
 *      STORAGE_PUBLIC_ENDPOINT=http://localhost:8333
 *    plus Compose PostgreSQL/RabbitMQ/SeaweedFS and the `local` profile (API + worker in one JVM).
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... pnpm exec playwright test --grep '@phase-7'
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
  await expect(page.getByRole('link', { name: 'Social accounts' })).toBeVisible({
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

async function waitForJob(page: Page, jobId: string): Promise<{ status: number; body: unknown }> {
  for (let attempt = 0; attempt < 180; attempt += 1) {
    const job = await apiCall(page, `/api/v1/jobs/${jobId}`, 'GET');
    const status = String((job.body as Record<string, unknown>).status ?? '');
    if (status === 'SUCCEEDED' || status === 'FAILED') return job;
    await page.waitForTimeout(500);
  }
  return { status: 408, body: { error: 'job did not finish in time' } };
}

async function uploadImage(page: Page, label: string): Promise<string> {
  return page.evaluate(
    async ({ label, pngBase64 }) => {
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
    { label, pngBase64: PNG_BYTES.toString('base64') },
  );
}

/** Seeds series → topic → script → approve through the API using the deterministic stub model. */
async function seedApprovedScript(page: Page, runId: string): Promise<{ seriesId: string; scriptId: string }> {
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
    name: `E2E Publishing Series ${runId}`,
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
    idempotencyKey: `e2e-publish-topic-${runId}`,
  });
  if (topic.status >= 400) throw new Error(`topic generate failed: ${JSON.stringify(topic)}`);
  const topicJob = await waitForJob(page, String((topic.body as Record<string, unknown>).id ?? ''));
  if (String((topicJob.body as Record<string, unknown>).status) !== 'SUCCEEDED') {
    throw new Error(`topic job failed: ${JSON.stringify(topicJob)}`);
  }
  const topics = await apiCall(page, `/api/v1/topics?seriesId=${seriesId}`, 'GET');
  const topicId = String(((topics.body as Array<Record<string, unknown>>)[0] ?? {}).id ?? '');
  const script = await apiCall(page, '/api/v1/scripts/generate', 'POST', {
    topicId,
    idempotencyKey: `e2e-publish-script-${runId}`,
  });
  if (script.status >= 400) throw new Error(`script generate failed: ${JSON.stringify(script)}`);
  const scriptJob = await waitForJob(page, String((script.body as Record<string, unknown>).id ?? ''));
  if (String((scriptJob.body as Record<string, unknown>).status) !== 'SUCCEEDED') {
    throw new Error(`script job failed: ${JSON.stringify(scriptJob)}`);
  }
  const scriptId = String((scriptJob.body as Record<string, unknown>).entityId ?? '');
  const approved = await apiCall(page, `/api/v1/scripts/${scriptId}/approve`, 'POST');
  if (approved.status >= 400) throw new Error(`approve failed: ${JSON.stringify(approved)}`);
  return { seriesId, scriptId };
}


/** Creates a video project from the approved script, assigns the image and renders a DRAFT MP4. */
async function createRenderedVideo(
  page: Page,
  scriptId: string,
  assetId: string,
  title: string,
): Promise<string> {
  const created = await apiCall(page, '/api/v1/videos', 'POST', { scriptId, title });
  if (created.status >= 400) throw new Error(`video create failed: ${JSON.stringify(created)}`);
  const projectId = String((created.body as Record<string, unknown>).id ?? '');
  const detail = await apiCall(page, `/api/v1/videos/${projectId}`, 'GET');
  const scenes = ((detail.body as Record<string, unknown>).scenes ?? []) as Array<
    Record<string, unknown>
  >;
  for (const scene of scenes) {
    const patched = await apiCall(
      page,
      `/api/v1/videos/${projectId}/scenes/${String(scene.id)}`,
      'PATCH',
      { assetId },
    );
    if (patched.status >= 400) throw new Error(`scene patch failed: ${JSON.stringify(patched)}`);
  }
  const rendered = await apiCall(page, `/api/v1/videos/${projectId}/render`, 'POST', {
    quality: 'DRAFT',
  });
  if (rendered.status >= 400) throw new Error(`render failed: ${JSON.stringify(rendered)}`);
  const job = await waitForJob(page, String((rendered.body as Record<string, unknown>).id ?? ''));
  if (String((job.body as Record<string, unknown>).status) !== 'SUCCEEDED') {
    throw new Error(`render job failed: ${JSON.stringify(job)}`);
  }
  return projectId;
}

test.describe('@phase-7 @http-phase7 HTTP social publishing flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode publishing flows against a running stack',
  );

  test('unauthenticated publishing access is denied with problem+json', async ({ request }) => {
    const response = await request.get(`${baseUrl}/api/v1/publishing/jobs`);
    expect(response.status()).toBe(401);
    expect(response.headers()['content-type'] ?? '').toContain('application/problem+json');
    const accounts = await request.get(`${baseUrl}/api/v1/social/accounts`);
    expect(accounts.status()).toBe(401);
  });

  test('connects a YouTube account, publishes a rendered video and records attempts', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      !process.env.E2E_STUB_PROVIDER_URL,
      'Set E2E_STUB_PROVIDER_URL (stub provider + OAuth/YouTube stub + local-models loopback API)',
    );
    await signIn(page, adminEmail, adminPassword);
    await expect(page.getByLabel('Workspace', { exact: true })).not.toHaveValue('');
    const setup = await configureStubModelRoute(
      page,
      process.env.E2E_STUB_PROVIDER_URL ?? '',
    );
    expect(setup.ok, JSON.stringify(setup.detail)).toBe(true);

    const runId = String(Date.now());
    const { seriesId, scriptId } = await seedApprovedScript(page, runId);
    const assetId = await uploadImage(page, `E2E Publish Image ${runId}`);
    const projectTitle = `E2E Publish Video ${runId}`;
    const projectId = await createRenderedVideo(page, scriptId, assetId, projectTitle);

    // ---- Social accounts: persist media delivery and connect through the stub OAuth consent ----
    await page.getByRole('link', { name: 'Social accounts' }).click();
    await expect(page.getByRole('heading', { name: 'Social accounts' })).toBeVisible();
    await expect(page.getByText('TEMPORARY_SIGNED_HOSTING')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Save media delivery' }).click();
    await expect(page.getByRole('status')).toContainText(
      'Media delivery set to TEMPORARY_SIGNED_HOSTING.',
      { timeout: 15_000 },
    );

    // Onboarding: select the destination, review the requested permissions, then approve on the
    // stub provider consent screen.
    await page.getByRole('button', { name: 'Connect YouTube' }).click();
    await expect(page.getByText('Permissions requested')).toBeVisible();
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(page.getByRole('status')).toContainText(
      'is connected and its tokens are stored encrypted',
      { timeout: 30_000 },
    );
    await expect(page.getByText('E2E Creator Channel')).toBeVisible();

    // Reload read-back: accounts and delivery are persisted; raw tokens never reach the browser.
    await page.reload();
    await expect(page.getByText('E2E Creator Channel')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('CONNECTED').first()).toBeVisible();
    expect(await page.content()).not.toMatch(/ya29\.e2e/);

    // ---- Publishing calendar: schedule with approval required, approve and publish ----
    await page.getByRole('link', { name: 'Publishing calendar' }).click();
    await expect(page.getByRole('heading', { name: 'Publishing calendar' })).toBeVisible();
    const jobTitle = `E2E Publish ${runId}`;
    await page.getByLabel('Video project').selectOption(projectId);
    await page.getByLabel('Title').fill(jobTitle);
    await page.getByLabel('Caption').fill('E2E caption #demo');
    // A due job (five minutes ago) so "Publish now" claims and publishes it immediately.
    const due = new Date(Date.now() - 5 * 60_000);
    const pad = (value: number) => String(value).padStart(2, '0');
    await page
      .getByLabel('Scheduled at')
      .fill(
        `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}T${pad(due.getHours())}:${pad(due.getMinutes())}`,
      );
    await page.getByRole('button', { name: 'Schedule publish' }).click();
    await expect(page.getByRole('status')).toContainText(
      'Publishing job queued and waiting for approval.',
      { timeout: 15_000 },
    );

    const row = page.locator('tr', { hasText: jobTitle });
    await expect(row).toBeVisible();
    await expect(row.getByText('APPROVAL_REQUIRED')).toBeVisible();
    await expect(row.getByText('PENDING')).toBeVisible();

    await row.getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByRole('status')).toContainText('Job approved and scheduled.', {
      timeout: 15_000,
    });
    await expect(row.getByText('SCHEDULED')).toBeVisible();

    // Duplicate protection: the same video + account cannot be scheduled twice.
    await page.getByLabel('Title').fill(`${jobTitle} duplicate`);
    await page.getByRole('button', { name: 'Schedule publish' }).click();
    await expect(page.getByRole('alert')).toContainText('DUPLICATE_PUBLISHING_JOB', {
      timeout: 15_000,
    });

    await row.getByRole('button', { name: 'Publish now' }).click();
    await expect(page.getByRole('status')).toContainText('Published as yt-video-e2e.', {
      timeout: 45_000,
    });
    await expect(row.getByText('PUBLISHED')).toBeVisible();
    await expect(row.getByText('yt-video-e2e')).toBeVisible();

    // Attempt history is persisted and immutable.
    await row.getByRole('button', { name: 'Attempts' }).click();
    await expect(page.getByText('Uploaded to YouTube as yt-video-e2e')).toBeVisible({
      timeout: 15_000,
    });

    // Reload read-back: the external post id and attempts survive a refresh.
    await page.reload();
    await expect(page.getByRole('link', { name: 'Publishing calendar' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('link', { name: 'Publishing calendar' }).click();
    const reloadedRow = page.locator('tr', { hasText: jobTitle });
    await expect(reloadedRow).toBeVisible({ timeout: 15_000 });
    await expect(reloadedRow.getByText('yt-video-e2e')).toBeVisible();

    // Cleanup: deleting the video project cascades the publishing job; the series is removed too.
    const removedProject = await apiCall(page, `/api/v1/videos/${projectId}`, 'DELETE');
    expect(removedProject.status).toBe(204);
    const removedSeries = await apiCall(page, `/api/v1/series/${seriesId}`, 'DELETE');
    expect(removedSeries.status).toBe(204);
    if (setup.credentialId) {
      const removed = await apiCall(page, `/api/v1/providers/credentials/${setup.credentialId}`, 'DELETE');
      expect([204, 404]).toContain(removed.status);
    }
  });
});


