import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CredentialDto, ProviderDto, ProviderModelDto, TaskMappingDto } from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpProvidersScreen } from './http-providers';

const httpClientMock = vi.hoisted(() => ({
  listProviders: vi.fn(),
  registerProvider: vi.fn(),
  updateProvider: vi.fn(),
  deleteProvider: vi.fn(),
  discoverModels: vi.fn(),
  probeProviderHealth: vi.fn(),
  listCredentials: vi.fn(),
  addCredential: vi.fn(),
  deleteCredential: vi.fn(),
  validateCredential: vi.fn(),
  setCredentialBudget: vi.fn(),
  listModels: vi.fn(),
  toggleModel: vi.fn(),
  setModelCapabilities: vi.fn(),
  listTaskMappings: vi.fn(),
  setTaskMapping: vi.fn(),
  usageSummary: vi.fn(),
  listBudgets: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const provider: ProviderDto = {
  id: 'prov-1',
  providerCode: 'openai_compatible',
  providerName: 'Custom OpenAI-compatible',
  vendor: 'Test',
  baseUrl: 'https://api.example.com/v1',
  authType: 'API_KEY',
  enabled: true,
  customEndpoint: true,
  supportedCapabilities: ['TEXT', 'IMAGE'],
  health: 'UNKNOWN',
  healthLatencyMs: null,
  healthCheckedAt: null,
  createdAt: '2026-12-25T10:00:00Z',
};

const credential: CredentialDto = {
  id: 'cred-1',
  workspaceId: 'ws-a',
  providerId: 'prov-1',
  credentialName: 'Primary key',
  billingMode: 'BYOK',
  maskedSecret: 'sk-l••••••••-7890',
  encryptionKeyVersion: 'k1',
  validationStatus: 'UNVALIDATED',
  lastValidatedAt: null,
  enabled: true,
  monthlyBudgetUsd: 5,
  spentUsd: 0.02,
};

const textModel: ProviderModelDto = {
  id: 'model-text',
  providerId: 'prov-1',
  externalModelId: 'gpt-4o-mini',
  displayName: 'GPT-4o mini',
  modelType: 'TEXT',
  capabilities: ['TEXT'],
  capabilitiesSource: 'DISCOVERED',
  pricing: { inputPer1k: 1, outputPer1k: 2 },
  enabled: true,
  latencyMs: null,
};

const fallbackModel: ProviderModelDto = {
  ...textModel,
  id: 'model-fallback',
  externalModelId: 'gpt-4o-fallback',
  displayName: 'GPT-4o fallback',
};

function mapping(overrides: Partial<TaskMappingDto> = {}): TaskMappingDto {
  return {
    task: 'TOPIC_IDEATION',
    providerId: null,
    modelId: null,
    fallbackModelId: null,
    timeoutSeconds: 60,
    maxRetries: 1,
    ...overrides,
  };
}

function primeMocks() {
  httpClientMock.listProviders.mockResolvedValue([provider]);
  httpClientMock.listCredentials.mockResolvedValue([credential]);
  httpClientMock.listModels.mockResolvedValue([textModel, fallbackModel]);
  httpClientMock.listTaskMappings.mockResolvedValue([
    mapping(),
    mapping({ task: 'SCRIPT_GENERATION' }),
  ]);
  httpClientMock.listBudgets.mockResolvedValue([
    {
      id: 'budget-1',
      scope: 'CREDENTIAL',
      targetId: 'cred-1',
      period: 'MONTHLY',
      amount: 5,
      currency: 'USD',
      spent: 0.02,
    },
  ]);
  httpClientMock.usageSummary.mockResolvedValue({
    from: '2026-11-26',
    to: '2026-12-25',
    requests: 1,
    inputTokens: 12,
    outputTokens: 5,
    estimatedCostUsd: 0.022,
    actualCostUsd: null,
    byProvider: [{ providerId: 'prov-1', requests: 1, estimatedCostUsd: 0.022 }],
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  primeMocks();
});

describe('HttpProvidersScreen', () => {
  it('loads persisted providers, masked credentials, models, routing and usage', async () => {
    render(<HttpProvidersScreen workspaceId="ws-a" />);

    expect((await screen.findAllByText('Custom OpenAI-compatible')).length).toBeGreaterThan(0);
    expect(screen.getByText('Primary key')).toBeInTheDocument();
    expect(screen.getByText('sk-l••••••••-7890')).toBeInTheDocument();
    expect(screen.getAllByText('GPT-4o mini').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Not checked yet').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\$0\.02/).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain('sk-live');
    expect(httpClientMock.listProviders).toHaveBeenCalledTimes(1);
    expect(httpClientMock.usageSummary).toHaveBeenCalledTimes(1);
  });

  it('registers a provider through the persisted API and reloads the list', async () => {
    const user = userEvent.setup();
    httpClientMock.registerProvider.mockResolvedValue({
      ...provider,
      id: 'prov-2',
      providerName: 'My endpoint',
    });
    render(<HttpProvidersScreen workspaceId="ws-a" />);

    await screen.findAllByText('Custom OpenAI-compatible');
    const nameInput = screen.getByLabelText('Provider name');
    await user.clear(nameInput);
    await user.type(nameInput, 'My endpoint');
    const urlInput = screen.getByLabelText('Base URL');
    await user.clear(urlInput);
    await user.type(urlInput, 'https://custom.example.com/v1');
    await user.click(screen.getByRole('button', { name: 'Register provider' }));

    await waitFor(() =>
      expect(httpClientMock.registerProvider).toHaveBeenCalledWith({
        providerCode: 'openai_compatible',
        providerName: 'My endpoint',
        vendor: 'Custom',
        baseUrl: 'https://custom.example.com/v1',
        capabilities: ['TEXT', 'IMAGE'],
      }),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Registered My endpoint.'));
    expect(httpClientMock.listProviders).toHaveBeenCalledTimes(2);
  });

  it('surfaces backend problem codes instead of mock success', async () => {
    const user = userEvent.setup();
    httpClientMock.registerProvider.mockRejectedValueOnce(
      new HttpApiError({
        status: 409,
        code: 'PROVIDER_CODE_EXISTS',
        requestId: 'req-9',
        message: 'A provider with code already exists.',
      }),
    );
    render(<HttpProvidersScreen workspaceId="ws-a" />);
    await screen.findAllByText('Custom OpenAI-compatible');

    await user.click(screen.getByRole('button', { name: 'Register provider' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /A provider with code already exists\..*PROVIDER_CODE_EXISTS/,
    );
  });

  it('adds credentials, validates them and updates budgets', async () => {
    const user = userEvent.setup();
    httpClientMock.addCredential.mockResolvedValue({ ...credential, id: 'cred-2' });
    httpClientMock.validateCredential.mockResolvedValue({
      ...credential,
      validationStatus: 'VALID',
      validationDetail:
        'ElevenLabs models endpoint reachable (key accepted; /user returned HTTP 401 — grant the user_read scope for profile/balance data).',
    });
    httpClientMock.setCredentialBudget.mockResolvedValue({ ...credential, monthlyBudgetUsd: 25 });
    render(<HttpProvidersScreen workspaceId="ws-a" />);
    await screen.findAllByText('Custom OpenAI-compatible');

    await user.type(screen.getByLabelText('Credential name'), 'Backup key');
    await user.type(screen.getByLabelText('API key'), 'sk-test-secret-123456');
    await user.type(screen.getByLabelText('Monthly budget (USD)'), '10');
    await user.click(screen.getByRole('button', { name: 'Add credential' }));

    await waitFor(() =>
      expect(httpClientMock.addCredential).toHaveBeenCalledWith({
        providerId: 'prov-1',
        credentialName: 'Backup key',
        billingMode: 'BYOK',
        apiKey: 'sk-test-secret-123456',
        monthlyBudgetUsd: 10,
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Validate Primary key' }));
    await waitFor(() => expect(httpClientMock.validateCredential).toHaveBeenCalledWith('cred-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        /Key works — ElevenLabs models endpoint reachable \(key accepted; \/user returned HTTP 401/,
      ),
    );

    const budgetInput = screen.getByLabelText('Monthly budget for Primary key');
    await user.clear(budgetInput);
    await user.type(budgetInput, '25');
    await user.click(screen.getByRole('button', { name: 'Save budget for Primary key' }));
    await waitFor(() =>
      expect(httpClientMock.setCredentialBudget).toHaveBeenCalledWith('cred-1', {
        scope: 'CREDENTIAL',
        period: 'MONTHLY',
        amount: 25,
        currency: 'USD',
      }),
    );
  });

  it('routes tasks with an explicit fallback and clears routing when unset', async () => {
    const user = userEvent.setup();
    const routed = mapping({
      modelId: 'model-text',
      providerId: 'prov-1',
      fallbackModelId: 'model-fallback',
    });
    httpClientMock.setTaskMapping.mockResolvedValueOnce(routed).mockResolvedValueOnce(mapping());
    render(<HttpProvidersScreen workspaceId="ws-a" />);
    await screen.findAllByText('Custom OpenAI-compatible');

    await user.selectOptions(screen.getByLabelText('Primary model for TOPIC_IDEATION'), 'model-text');
    await waitFor(() =>
      expect(httpClientMock.setTaskMapping).toHaveBeenCalledWith({
        task: 'TOPIC_IDEATION',
        modelId: 'model-text',
        fallbackModelId: null,
        timeoutSeconds: 60,
        maxRetries: 1,
      }),
    );

    await user.selectOptions(
      screen.getByLabelText('Fallback model for SCRIPT_GENERATION'),
      'model-fallback',
    );
    await waitFor(() =>
      expect(httpClientMock.setTaskMapping).toHaveBeenCalledWith({
        task: 'SCRIPT_GENERATION',
        modelId: null,
        fallbackModelId: null,
        timeoutSeconds: 60,
        maxRetries: 1,
      }),
    );
  });

  it('edits a provider base URL (e.g. Cloudflare account id) through the API', async () => {
    const user = userEvent.setup();
    httpClientMock.updateProvider.mockResolvedValue({
      ...provider,
      baseUrl: 'https://api.cloudflare.com/client/v4/accounts/acc-123/ai',
    });
    render(<HttpProvidersScreen workspaceId="ws-a" />);
    await screen.findAllByText('Custom OpenAI-compatible');

    await user.click(
      screen.getByRole('button', { name: 'Edit provider URL for Custom OpenAI-compatible' }),
    );
    const input = screen.getByLabelText('Base URL for Custom OpenAI-compatible');
    await user.clear(input);
    await user.type(input, 'https://api.cloudflare.com/client/v4/accounts/acc-123/ai');
    await user.click(screen.getByRole('button', { name: 'Save URL' }));

    await waitFor(() =>
      expect(httpClientMock.updateProvider).toHaveBeenCalledWith('prov-1', {
        baseUrl: 'https://api.cloudflare.com/client/v4/accounts/acc-123/ai',
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Updated Base URL for Custom OpenAI-compatible.',
      ),
    );
  });

  it('tags a model with an additional capability through the API', async () => {
    const user = userEvent.setup();
    httpClientMock.setModelCapabilities.mockResolvedValue({
      ...textModel,
      capabilities: ['TEXT', 'VIDEO'],
      capabilitiesSource: 'CONFIGURED',
    });
    render(<HttpProvidersScreen workspaceId="ws-a" />);
    await screen.findAllByText('Custom OpenAI-compatible');

    await user.click(
      screen.getByRole('button', { name: 'Add VIDEO capability for GPT-4o mini' }),
    );
    await waitFor(() =>
      expect(httpClientMock.setModelCapabilities).toHaveBeenCalledWith('model-text', ['TEXT', 'VIDEO']),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'GPT-4o mini capabilities: Text, Video clips (set by you).',
      ),
    );
  });

  it('requires explicit confirmation before deleting a provider', async () => {
    const user = userEvent.setup();
    httpClientMock.deleteProvider.mockResolvedValue(undefined);
    render(<HttpProvidersScreen workspaceId="ws-a" />);
    await screen.findAllByText('Custom OpenAI-compatible');

    await user.click(
      screen.getByRole('button', { name: 'Delete provider Custom OpenAI-compatible' }),
    );
    expect(httpClientMock.deleteProvider).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole('button', { name: 'Confirm delete provider Custom OpenAI-compatible' }),
    );
    await waitFor(() => expect(httpClientMock.deleteProvider).toHaveBeenCalledWith('prov-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Removed provider Custom OpenAI-compatible',
      ),
    );
  });

  it('toggles models and providers and runs discovery and health probes', async () => {
    const user = userEvent.setup();
    httpClientMock.updateProvider.mockResolvedValue({ ...provider, enabled: false });
    httpClientMock.toggleModel.mockResolvedValue({ ...textModel, enabled: false });
    httpClientMock.discoverModels.mockResolvedValue({
      providerId: 'prov-1',
      source: 'REMOTE_API',
      discovered: 2,
      models: [textModel, fallbackModel],
    });
    httpClientMock.probeProviderHealth.mockResolvedValue({
      providerId: 'prov-1',
      health: 'HEALTHY',
      latencyMs: 42,
      checkedAt: '2026-12-25T10:05:00Z',
      detail: 'Models endpoint reachable.',
    });
    render(<HttpProvidersScreen workspaceId="ws-a" />);
    await screen.findAllByText('Custom OpenAI-compatible');

    await user.click(
      screen.getByRole('button', { name: 'Toggle provider Custom OpenAI-compatible' }),
    );
    await waitFor(() =>
      expect(httpClientMock.updateProvider).toHaveBeenCalledWith('prov-1', { enabled: false }),
    );

    await user.click(
      screen.getByRole('button', { name: 'Discover models for Custom OpenAI-compatible' }),
    );
    await waitFor(() => expect(httpClientMock.discoverModels).toHaveBeenCalledWith('prov-1'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2 models available'));

    await user.click(
      screen.getByRole('button', { name: 'Probe health for Custom OpenAI-compatible' }),
    );
    await waitFor(() => expect(httpClientMock.probeProviderHealth).toHaveBeenCalledWith('prov-1'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Healthy · 42 ms'));

    await user.click(screen.getByRole('switch', { name: 'Toggle model GPT-4o mini' }));
    await waitFor(() => expect(httpClientMock.toggleModel).toHaveBeenCalledWith('model-text', false));
  });
});
