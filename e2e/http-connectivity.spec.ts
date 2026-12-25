import { expect, test } from '@playwright/test';

/**
 * HTTP-mode connectivity smoke against a running stack (Compose frontend or backend base URL).
 * Run with E2E_BASE_URL=http://localhost:3000 pnpm test:e2e -- --grep @http-phase1
 * When E2E_BASE_URL is not provided the test is skipped explicitly (no implicit pass).
 *
 * @phase-1 @http-phase1
 */
const baseUrl = process.env.E2E_BASE_URL;

test.describe('@phase-1 @http-phase1 HTTP backend connectivity', () => {
  test.skip(!baseUrl, 'Set E2E_BASE_URL to the running local stack to execute HTTP-mode checks');

  test('reaches the backend system endpoint through the same-origin proxy', async ({ request }) => {
    const response = await request.get(`${baseUrl}/api/v1/system/info`);
    expect(response.status()).toBe(200);
    const info = (await response.json()) as { service: string; apiVersion: string; runtimeRole: string };
    expect(info.service).toBe('yippilo-studio-service');
    expect(info.apiVersion).toBe('v1');
    expect(info.runtimeRole.toLowerCase()).toMatch(/^(api|local|test)$/);
  });

  test('serves the SPA and renders the login screen in HTTP mode', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
    await expect(page.getByText(/database-backed session cookie/i)).toBeVisible();
  });

  test('unauthenticated API calls are denied with problem+json', async ({ request }) => {
    const response = await request.get(`${baseUrl}/api/v1/workspaces`);
    expect(response.status()).toBe(401);
    expect(response.headers()['content-type'] ?? '').toContain('application/problem+json');
    const problem = (await response.json()) as { code: string };
    expect(problem.code).toBe('UNAUTHENTICATED');
  });
});
