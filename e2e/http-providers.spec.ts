import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 3 / T026 HTTP-mode provider-hub flows against a running local stack:
 *
 *   login → AI providers tab → SSRF rejection → register provider → reload read-back →
 *   add credential (raw secret never rendered) → validate → discover models → route a task →
 *   clear routing → remove credential.
 *
 * Requirements:
 *  - E2E_BASE_URL points at the SPA (Compose frontend or Vite with VITE_API_MODE=http)
 *  - E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD match the backend bootstrap administrator
 *  - Optional: E2E_STUB_PROVIDER_URL — a WireMock/OpenAI-compatible stub base URL reachable from
 *    the API process (the API test stack must allow loopback provider endpoints). Validation and
 *    model discovery flows are skipped explicitly when it is not provided.
 *
 * Run: E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... pnpm test:e2e -- --grep '@phase-3'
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
  await expect(page.getByRole('link', { name: 'AI Providers' })).toBeVisible({ timeout: 15_000 });
}

async function openProvidersTab(page: Page) {
  await page.getByRole('link', { name: 'AI Providers' }).click();
  await expect(page.getByText('Built-in providers are seeded from the adapter catalog')).toBeVisible();
  await expect(page.getByText('Google Gemini', { exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });
}

test.describe('@phase-3 @http-phase3 HTTP provider hub flows', () => {
  test.skip(
    !baseUrl || !adminPassword,
    'Set E2E_BASE_URL and E2E_ADMIN_PASSWORD to run HTTP-mode provider-hub flows against a running stack',
  );

  test('unauthenticated provider access is denied with problem+json', async ({ request }) => {
    const response = await request.get(`${baseUrl}/api/v1/providers`);
    expect(response.status()).toBe(401);
    expect(response.headers()['content-type'] ?? '').toContain('application/problem+json');
  });

  test('registers providers with SSRF validation and shows seeded providers after reload', async ({
    page,
  }) => {
    await signIn(page, adminEmail, adminPassword);
    await openProvidersTab(page);

    await expect(page.getByText('Google Gemini', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('ElevenLabs', { exact: true }).first()).toBeVisible();

    const registerButton = page.getByRole('button', { name: 'Register provider' });
    const urlInput = page.getByLabel('Base URL', { exact: true });

    // Private-network endpoint must be rejected by the backend SSRF guard (visible error).
    await urlInput.fill('http://10.0.0.5/v1');
    await registerButton.click();
    await expect(page.getByRole('alert')).toContainText('UNSAFE_ENDPOINT');

    // A public HTTPS endpoint is accepted on a fresh stack; 409 is surfaced explicitly otherwise.
    const stamp = Date.now();
    await page.getByLabel('Provider name').fill(`E2E endpoint ${stamp}`);
    await urlInput.fill('https://api.openai.com/v1');
    const registerResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/providers') && response.request().method() === 'POST',
    );
    await registerButton.click();
    const response = await registerResponse;
    expect([201, 409]).toContain(response.status());

    await page.reload();
    await expect(page.getByRole('link', { name: 'AI Providers' })).toBeVisible({ timeout: 15_000 });
    await openProvidersTab(page);
    await expect(
      page.getByRole('cell').filter({ hasText: 'openai_compatible' }).first(),
    ).toBeVisible();
  });

  test('adds an encrypted credential, never renders the raw secret, and removes it', async ({
    page,
  }) => {
    await signIn(page, adminEmail, adminPassword);
    await openProvidersTab(page);

    const stamp = Date.now();
    const credentialName = `e2e-key-${stamp}`;
    const rawSecret = `sk-e2e-supersecret-${stamp}`;

    await page.getByLabel('Credential provider').selectOption({ label: 'Google Gemini' });
    await page.getByLabel('Credential name').fill(credentialName);
    await page.getByLabel('API key').fill(rawSecret);
    await page.getByLabel('Monthly budget (USD)').fill('7');
    await page.getByRole('button', { name: 'Add credential' }).click();
    await expect(page.getByRole('status')).toContainText('Credential added');

    await expect(page.getByText(credentialName)).toBeVisible();
    await expect(page.getByText('UNVALIDATED').first()).toBeVisible();
    expect(await page.locator('body').innerText()).not.toContain(rawSecret);

    const listed = await page.request.get('/api/v1/providers/credentials');
    expect(listed.status()).toBe(200);
    const listedText = await listed.text();
    expect(listedText).toContain(credentialName);
    expect(listedText).not.toContain(rawSecret);

    await page.getByRole('button', { name: `Remove ${credentialName}` }).click();
    await waitForCredentialPresence(page, credentialName, false);
    await expect(page.getByRole('status')).toContainText('Removed credential');
  });

  test('validates the credential, discovers models and routes a task using a stub provider', async ({
    page,
  }) => {
    test.skip(
      !stubProviderUrl,
      'Set E2E_STUB_PROVIDER_URL (reachable from the API with loopback providers enabled) to run validation/discovery/routing checks',
    );
    await signIn(page, adminEmail, adminPassword);
    await openProvidersTab(page);

    const setup = await page.evaluate(async (stubUrl) => {
      await fetch('/api/v1/auth/session', { credentials: 'include' });
      const xsrf = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        ?.split('=')[1];
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': decodeURIComponent(xsrf ?? ''),
      };
      const providers = (await fetch('/api/v1/providers', { credentials: 'include' }).then(
        (response) => response.json(),
      )) as Array<{ id: string; providerCode: string; providerName: string }>;
      const existing = providers.find((provider) => provider.providerCode === 'openai_compatible');
      if (existing) {
        const response = await fetch(`/api/v1/providers/${existing.id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers,
          body: JSON.stringify({ baseUrl: stubUrl, enabled: true }),
        });
        return { status: response.status, providerName: existing.providerName };
      }
      const response = await fetch('/api/v1/providers', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          providerCode: 'openai_compatible',
          providerName: 'Stub OpenAI-compatible',
          vendor: 'E2E',
          baseUrl: stubUrl,
          capabilities: ['TEXT', 'IMAGE'],
        }),
      });
      const created = (await response.json()) as { providerName?: string };
      return {
        status: response.status,
        providerName: created.providerName ?? 'Stub OpenAI-compatible',
      };
    }, stubProviderUrl ?? '');
    expect([200, 201]).toContain(setup.status);
    const providerName = setup.providerName;

    await page.reload();
    await expect(page.getByRole('link', { name: 'AI Providers' })).toBeVisible({ timeout: 15_000 });
    await openProvidersTab(page);

    const stamp = Date.now();
    const credentialName = `stub-key-${stamp}`;
    await page.getByLabel('Credential provider').selectOption({ label: providerName });
    await page.getByLabel('Credential name').fill(credentialName);
    await page.getByLabel('API key').fill(`sk-stub-secret-${stamp}`);
    await page.getByLabel('Monthly budget (USD)').fill('5');
    await page.getByRole('button', { name: 'Add credential' }).click();
    await expect(page.getByRole('status')).toContainText('Credential added');

    await page.getByRole('button', { name: `Validate ${credentialName}` }).click();
    await expect(page.getByRole('status')).toContainText('VALID', { timeout: 15_000 });

    await page.getByRole('button', { name: `Discover models for ${providerName}` }).click();
    await expect(page.getByRole('status')).toContainText('models available', { timeout: 15_000 });

    await page
      .getByLabel('Primary model for TOPIC_IDEATION')
      .selectOption({ label: 'gpt-4o-mini' });
    await expect(page.getByRole('status')).toContainText('→ gpt-4o-mini', { timeout: 15_000 });

    await page.getByLabel('Primary model for TOPIC_IDEATION').selectOption('');
    await expect(page.getByRole('status')).toContainText('→ unset', { timeout: 15_000 });

    await page.getByRole('button', { name: `Remove ${credentialName}` }).click();
    await waitForCredentialPresence(page, credentialName, false);
  });
});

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
