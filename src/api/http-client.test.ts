import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HttpApiError,
  HttpTransportError,
  YippiloHttpClient,
  describeHttpError,
  onUnauthorized,
} from './http-client';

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

  it('updates the profile with a PUT request carrying the CSRF header', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-abc';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(200, {
        id: 'u1',
        email: 'admin@yippilo.local',
        displayName: 'Renamed Admin',
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true,
        preferences: { locale: 'en-GB' },
        createdAt: '2026-12-25T10:00:00Z',
      }),
    );

    const updated = await new YippiloHttpClient().updateProfile({
      displayName: 'Renamed Admin',
      preferences: { locale: 'en-GB' },
    });

    expect(updated.displayName).toBe('Renamed Admin');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/users/me');
    expect(init?.method).toBe('PUT');
    expect((init?.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('csrf-abc');
    expect(JSON.parse(String(init?.body))).toEqual({
      displayName: 'Renamed Admin',
      preferences: { locale: 'en-GB' },
    });
  });

  it('calls workspace read/write endpoints with the expected paths', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-ws';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => jsonResponse(200, {}));
    const client = new YippiloHttpClient();

    await client.listWorkspaces(1, 10);
    await client.getWorkspace('ws-1');
    await client.listMembers('ws-1');
    await client.listProjects('ws-1');
    await client.createWorkspace({ name: 'New WS' });
    await client.updateWorkspace('ws-1', { name: 'Renamed' });

    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).toEqual([
      '/api/v1/workspaces?page=1&size=10',
      '/api/v1/workspaces/ws-1',
      '/api/v1/workspaces/ws-1/members',
      '/api/v1/workspaces/ws-1/projects',
      '/api/v1/workspaces',
      '/api/v1/workspaces/ws-1',
    ]);
    expect(fetchMock.mock.calls[4][1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[5][1]?.method).toBe('PUT');
  });

  it('notifies unauthorized listeners on 401 for authenticated calls but not for failed login', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-unauth';
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);
    try {
      const fetchMock = vi.spyOn(globalThis, 'fetch');
      fetchMock.mockResolvedValueOnce(
        jsonResponse(401, { code: 'UNAUTHENTICATED', detail: 'Sign in to access this resource.' }),
      );
      await expect(new YippiloHttpClient().getWorkspace('ws-1')).rejects.toBeInstanceOf(HttpApiError);
      expect(listener).toHaveBeenCalledTimes(1);

      fetchMock.mockResolvedValueOnce(
        jsonResponse(401, { code: 'INVALID_CREDENTIALS', detail: 'Invalid email or password.' }),
      );
      await expect(new YippiloHttpClient().login('admin@yippilo.local', 'wrong')).rejects.toBeInstanceOf(
        HttpApiError,
      );
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });

  it('registers a new account with POST /api/v1/auth/register and the CSRF header', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-register';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(201, {
        id: 'u2',
        email: 'new.creator@yippilo.local',
        displayName: 'New Creator',
        role: 'MEMBER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-12-27T09:00:00Z',
      }),
    );

    const created = await new YippiloHttpClient().register({
      email: 'new.creator@yippilo.local',
      password: 'long-enough-password',
      displayName: 'New Creator',
    });

    expect(created).toMatchObject({ email: 'new.creator@yippilo.local', role: 'MEMBER', emailVerified: false });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/auth/register');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('csrf-register');
    expect(JSON.parse(String(init?.body))).toEqual({
      email: 'new.creator@yippilo.local',
      password: 'long-enough-password',
      displayName: 'New Creator',
    });
  });

  it('keeps a refused registration on the form instead of treating it as an expired session', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-refused';
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);
    try {
      const fetchMock = vi.spyOn(globalThis, 'fetch');
      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: 'Forbidden',
            status: 403,
            detail: 'Self-registration is disabled. Ask a workspace administrator for an invitation.',
            code: 'REGISTRATION_DISABLED',
            requestId: 'req-reg-1',
          }),
          { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      );

      await expect(
        new YippiloHttpClient().register({ email: 'a@b.test', password: 'long-enough-password', displayName: 'A' }),
      ).rejects.toMatchObject({ status: 403, code: 'REGISTRATION_DISABLED', requestId: 'req-reg-1' });
      expect(listener).not.toHaveBeenCalled();

      fetchMock.mockResolvedValueOnce(
        jsonResponse(401, { code: 'UNAUTHENTICATED', detail: 'Authentication required.' }),
      );
      await expect(
        new YippiloHttpClient().register({ email: 'a@b.test', password: 'long-enough-password', displayName: 'A' }),
      ).rejects.toBeInstanceOf(HttpApiError);
      expect(listener).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });

  it('stops notifying after unsubscribe', async () => {
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);
    unsubscribe();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(401, { code: 'UNAUTHENTICATED', detail: 'Expired.' }),
    );

    await expect(new YippiloHttpClient().me()).rejects.toBeInstanceOf(HttpApiError);
    expect(listener).not.toHaveBeenCalled();
  });

  it('formats API errors with code and request id for display', () => {
    const error = new HttpApiError({
      status: 403,
      code: 'WORKSPACE_ACCESS_DENIED',
      requestId: 'req-7',
      message: 'You do not have access to this workspace.',
    });

    expect(describeHttpError(error)).toBe(
      'You do not have access to this workspace. (WORKSPACE_ACCESS_DENIED · request req-7)',
    );
    expect(describeHttpError(new Error('Network down'))).toBe('Network down');
    expect(describeHttpError('boom')).toBe('Unexpected error');
  });

  it('sends the selected workspace header for tenant-scoped provider calls', async () => {
    localStorage.setItem('yippilo-studio-ui.activeWorkspaceId', 'ws-123');
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse(200, []));

    await new YippiloHttpClient().listProviders();

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/providers');
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-Workspace-Id']).toBe(
      'ws-123',
    );
    localStorage.removeItem('yippilo-studio-ui.activeWorkspaceId');
  });

  it('uploads media as multipart form data with CSRF and no JSON content type', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-upload';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(201, { id: 'asset-1', label: 'Poster' }),
    );
    const file = new File(['png-bytes'], 'poster.png', { type: 'image/png' });

    await new YippiloHttpClient().uploadMedia({
      file,
      label: 'Poster',
      license: 'CC0-1.0',
      attribution: 'Local fixture',
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/media/upload');
    expect(init?.method).toBe('POST');
    const headers = init?.headers as Record<string, string>;
    expect(headers['X-XSRF-TOKEN']).toBe('csrf-upload');
    expect(headers['Content-Type']).toBeUndefined();
    const form = init?.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect(form.get('file')).toBeInstanceOf(File);
    expect(form.get('label')).toBe('Poster');
    expect(form.get('license')).toBe('CC0-1.0');
    expect(form.get('attribution')).toBe('Local fixture');
  });

  it('builds the same-origin media download URL', () => {
    expect(new YippiloHttpClient().mediaDownloadUrl('asset-7')).toBe('/api/v1/media/asset-7/download');
    expect(new YippiloHttpClient('http://localhost:8080').mediaDownloadUrl('asset-7')).toBe(
      'http://localhost:8080/api/v1/media/asset-7/download',
    );
  });

  it('calls the social, media-delivery and publishing endpoints with the expected paths', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-social';
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse(200, {}));

    const client = new YippiloHttpClient();
    await client.startSocialConnect('YOUTUBE');
    await client.updateMediaDelivery({ mode: 'TEMPORARY_SIGNED_HOSTING', signedUrlTtlSeconds: 900 });
    await client.listPublishingJobs({ status: 'FAILED', page: 1, size: 20 });
    await client.approvePublishingJob('job-1');
    await client.runPublishingJob('job-2');

    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls).toEqual([
      '/api/v1/social/youtube/connect',
      '/api/v1/social/media-delivery',
      '/api/v1/publishing/jobs?status=FAILED&page=1&size=20',
      '/api/v1/publishing/jobs/job-1/approve',
      '/api/v1/publishing/jobs/job-2/run',
    ]);
    const connectInit = fetchMock.mock.calls[0][1];
    expect(connectInit?.method).toBe('POST');
    expect((connectInit?.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('csrf-social');
    expect(JSON.parse(String(connectInit?.body))).toEqual({});
    expect(fetchMock.mock.calls[1][1]?.method).toBe('PUT');
  });
});
