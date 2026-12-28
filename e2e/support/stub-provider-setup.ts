import type { Page } from '@playwright/test';

export async function configureStubModelRoute(
  page: Page,
  stubUrl: string,
): Promise<{
  ok: boolean;
  detail?: unknown;
  providerId?: string;
  credentialId?: string;
  credentialName?: string;
}> {
  return page.evaluate(async (baseUrl) => {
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
    let provider = providers.find((item) => item.providerCode === 'openai_compatible');
    if (!provider) {
      const created = await call('/api/v1/providers', 'POST', {
        providerCode: 'openai_compatible',
        providerName: 'Stub OpenAI-compatible',
        vendor: 'E2E',
        baseUrl,
        capabilities: ['TEXT', 'IMAGE'],
      });
      if (created.status >= 400 && created.status !== 409) return { ok: false, detail: created };
      const refreshed = await call('/api/v1/providers', 'GET');
      const list = Array.isArray(refreshed.body)
        ? (refreshed.body as Array<Record<string, unknown>>)
        : [];
      provider = list.find((item) => item.providerCode === 'openai_compatible');
      if (!provider) return { ok: false, detail: created };
    }

    const providerId = String(provider.id ?? '');
    const updated = await call(`/api/v1/providers/${providerId}`, 'PATCH', {
      baseUrl,
      enabled: true,
    });
    if (updated.status >= 400) return { ok: false, detail: updated };

    // Random suffix keeps concurrent E2E workers from colliding on the same millisecond name.
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const credential = await call('/api/v1/providers/credentials', 'POST', {
      providerId,
      credentialName: `e2e-stub-${stamp}`,
      billingMode: 'BYOK',
      apiKey: `sk-stub-e2e-${stamp}`,
    });
    if (credential.status >= 400) return { ok: false, detail: credential };
    const credentialName = `e2e-stub-${stamp}`;
    const credentialId = String(asRecord(credential.body).id ?? '');
    const validation = await call(
      `/api/v1/providers/credentials/${credentialId}/validate`,
      'POST',
    );
    if (validation.status >= 400) return { ok: false, detail: validation };

    const discovery = await call(`/api/v1/providers/${providerId}/models/discover`, 'POST');
    if (discovery.status >= 400) return { ok: false, detail: discovery };
    const models = asRecord(discovery.body).models;
    const modelList = Array.isArray(models) ? (models as Array<Record<string, unknown>>) : [];
    const model =
      modelList.find((item) => item.externalModelId === 'gpt-4o-mini') ??
      modelList.find((item) => item.modelType === 'TEXT') ??
      modelList[0];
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
    return { ok: true, providerId, credentialId, credentialName };
  }, stubUrl);
}
