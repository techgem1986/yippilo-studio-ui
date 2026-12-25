import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpApiError, HttpTransportError, YippiloHttpClient } from './http-client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function clearCookies() {
  document.cookie.split('; ').forEach((cookie) => {
    const name = cookie.split('=')[0];
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  clearCookies();
});

describe('YippiloHttpClient', () => {
  it('reads public runtime diagnostics and keeps cookies first-party', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(200, {
        service: 'yippilo-studio-service',
        version: '0.1.0',
        apiVersion: 'v1',
        runtimeRole: 'api',
        activeProfiles: ['api'],
        authenticated: false,
        serverTime: '2026-12-25T10:00:00Z',
      }),
    );

    const info = await new YippiloHttpClient().systemInfo();

    expect(info.service).toBe('yippilo-studio-service');
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/system/info', expect.objectContaining({ credentials: 'include' }));
  });

  it('obtains a CSRF token before unsafe requests and echoes it in X-XSRF-TOKEN', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, _init) => {
        const url = String(input);
        if (url === '/api/v1/auth/session') {
          document.cookie = 'XSRF-TOKEN=csrf-123';
          return jsonResponse(200, { authenticated: false, csrfToken: 'csrf-123' });
        }
        return jsonResponse(200, { authenticated: true, user: { id: 'u1', email: 'admin@yippilo.local', displayName: 'Local Admin', role: 'ADMIN', status: 'ACTIVE', emailVerified: true, createdAt: '2026-12-25T10:00:00Z' } });
      });

    await new YippiloHttpClient().login('admin@yippilo.local', 'secret-password');

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/v1/auth/session', expect.objectContaining({ method: 'GET' }));
    const loginCall = fetchMock.mock.calls[1];
    expect(loginCall[0]).toBe('/api/v1/auth/login');
    expect((loginCall[1]?.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('csrf-123');
  });

  it('decodes problem+json errors with backend code and request id', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          type: 'https://yippilo.local/problems/invalid_credentials',
          title: 'Authentication required',
          status: 401,
          detail: 'Invalid email or password.',
          code: 'INVALID_CREDENTIALS',
          requestId: 'req-42',
        }),
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
      ),
    );

    await expect(new YippiloHttpClient().systemInfo()).rejects.toMatchObject({
      name: 'HttpApiError',
      status: 401,
      code: 'INVALID_CREDENTIALS',
      requestId: 'req-42',
      message: 'Invalid email or password.',
    });
  });

  it('surfaces unmigrated operations as explicit errors instead of mock success', () => {
    const client = new YippiloHttpClient();
    expect(() => client.notMigrated('videos.render')).toThrow(HttpTransportError);
    expect(() => client.notMigrated('videos.render')).toThrow(/not implemented yet/);
  });

  it('exposes HttpApiError with normalized defaults for non-JSON failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('bad gateway', { status: 502 }));
    const error = await new YippiloHttpClient().systemInfo().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(HttpApiError);
    expect((error as HttpApiError).code).toBe('HTTP_ERROR');
    expect((error as HttpApiError).status).toBe(502);
  });
});
