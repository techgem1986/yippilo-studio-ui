import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import type {
  BudgetDto,
  CapabilityDto,
  CredentialDto,
  ProviderDto,
  ProviderModelDto,
  TaskMappingDto,
  TaskTypeDto,
  UsageSummaryDto,
} from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Field, Input, Panel, PanelHeader, Progress, Select, Switch } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { CAPABILITY_LABELS, HEALTH_LABELS, VALIDATION_LABELS, VALIDATION_TONE } from '@/data/labels';
import { PROVIDER_PRESETS } from '@/data/provider-presets';
import { TASK_LABELS } from '@/data/types';
import type { TaskType } from '@/data/types';
import { usd } from '@/lib/format';

const MODELS_PER_PAGE = 15;

const BUDGET_SCOPE_LABELS: Record<string, string> = {
  CREDENTIAL: 'One API key',
  WORKSPACE: 'Whole studio',
  GLOBAL: 'Whole studio',
};

const BUDGET_PERIOD_LABELS: Record<string, string> = {
  DAILY: 'Daily',
  MONTHLY: 'Monthly',
  WEEKLY: 'Weekly',
};

/** `1 retry`, `2 retries` — never `1 retries` (COPY-003). */
function retryLabel(count: number): string {
  return `${count} ${count === 1 ? 'retry' : 'retries'}`;
}

/** Only the hidden part of a stored key is shown — `••••••••68d9`, never the provider prefix. */
function keyMask(maskedSecret: string): string {
  const bullets = maskedSecret.indexOf('•');
  return bullets > 0 ? maskedSecret.slice(bullets) : maskedSecret;
}

const TASK_CAPABILITY: Record<TaskTypeDto, string> = {
  TOPIC_IDEATION: 'TEXT',
  SCRIPT_GENERATION: 'TEXT',
  IMAGE_GENERATION: 'IMAGE',
  VIDEO_GENERATION: 'VIDEO',
  VOICE_GENERATION: 'SPEECH',
  SPEECH_TO_TEXT: 'TRANSCRIBE',
  MUSIC_GENERATION: 'MUSIC',
};

const CAPABILITY_OPTIONS: CapabilityDto[] = ['TEXT', 'IMAGE', 'VIDEO', 'SPEECH', 'TRANSCRIBE', 'MUSIC'];

const HEALTH_TONE: Record<ProviderDto['health'], 'success' | 'warning' | 'danger' | 'neutral'> = {
  HEALTHY: 'success',
  DEGRADED: 'warning',
  DOWN: 'danger',
  UNKNOWN: 'neutral',
};

/**
 * AI Provider Hub (T024) for platform administrators. Every action is backed by the persisted
 * `/api/v1` provider endpoints: nothing is faked in the browser and secrets are only ever shown as
 * masked values.
 */
export function HttpProvidersScreen() {
  const defaultPreset = PROVIDER_PRESETS[PROVIDER_PRESETS.length - 1];
  const [providers, setProviders] = useState<ProviderDto[]>([]);
  const [credentials, setCredentials] = useState<CredentialDto[]>([]);
  const [models, setModels] = useState<ProviderModelDto[]>([]);
  const [mappings, setMappings] = useState<TaskMappingDto[]>([]);
  const [budgets, setBudgets] = useState<BudgetDto[]>([]);
  const [usage, setUsage] = useState<UsageSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [modelQuery, setModelQuery] = useState('');
  const [modelPage, setModelPage] = useState(0);

  const [presetCode, setPresetCode] = useState(defaultPreset.providerCode);
  const [providerName, setProviderName] = useState(defaultPreset.providerName);
  const [vendor, setVendor] = useState(defaultPreset.vendor);
  const [baseUrl, setBaseUrl] = useState(defaultPreset.baseUrl);

  const [credProviderId, setCredProviderId] = useState('');
  const [credName, setCredName] = useState('');
  const [credMode, setCredMode] = useState<'BYOK' | 'MANAGED'>('BYOK');
  const [credKey, setCredKey] = useState('');
  const [credBudget, setCredBudget] = useState('');
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const [urlEdit, setUrlEdit] = useState<{ id: string; value: string } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // FLOW-003: the catalogue can hold hundreds of models, so the list is collapsed by default,
  // searchable and paged (15 rows = 90 capability chips at most in the DOM).
  const filteredModels = useMemo(() => {
    const needle = modelQuery.trim().toLowerCase();
    if (!needle) return models;
    return models.filter((model) =>
      `${model.displayName} ${model.externalModelId}`.toLowerCase().includes(needle),
    );
  }, [models, modelQuery]);
  const modelPageCount = Math.max(1, Math.ceil(filteredModels.length / MODELS_PER_PAGE));
  const safeModelPage = Math.min(modelPage, modelPageCount - 1);
  const visibleModels = filteredModels.slice(
    safeModelPage * MODELS_PER_PAGE,
    safeModelPage * MODELS_PER_PAGE + MODELS_PER_PAGE,
  );

  const load = useCallback(async () => {
    try {
      const [providerList, credentialList, modelList, mappingList, budgetList, summary] =
        await Promise.all([
          httpClient.listProviders(),
          httpClient.listCredentials(),
          httpClient.listModels(),
          httpClient.listTaskMappings(),
          httpClient.listBudgets(),
          httpClient.usageSummary(),
        ]);
      setProviders(providerList);
      setCredentials(credentialList);
      setModels(modelList);
      setMappings(mappingList);
      setBudgets(budgetList);
      setUsage(summary);
      setCredProviderId((current) => current || providerList[0]?.id || '');
      setError(null);
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // The fetch resolves on a later tick, so the effect never sets state synchronously.
    void Promise.resolve().then(load);
  }, [load]);

  async function run(label: string, action: () => Promise<string | void>) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      await load();
      if (result) setMessage(result);
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(null);
    }
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">AI Providers</h1>
        <p className="mt-1 text-xs text-muted">
          {providers.length} AI services connected · {credentials.length} API{' '}
          {credentials.length === 1 ? 'key' : 'keys'} saved
        </p>
      </div>
    </div>
  );

  if (!loading && providers.length === 0 && credentials.length === 0 && error) {
    return (
      <div className="space-y-5">
        {header}
        <ErrorBanner error={error} />
      </div>
    );
  }

  const modelLabel = (modelId: string) =>
    models.find((model) => model.id === modelId)?.displayName ?? modelId;

  function pickPreset(code: string) {
    setPresetCode(code);
    const preset = PROVIDER_PRESETS.find((item) => item.providerCode === code);
    if (preset) {
      setProviderName(preset.providerName);
      setVendor(preset.vendor);
      setBaseUrl(preset.baseUrl);
    }
  }

  function registerProvider(event: React.FormEvent) {
    event.preventDefault();
    const preset = PROVIDER_PRESETS.find((item) => item.providerCode === presetCode);
    void run('register', async () => {
      await httpClient.registerProvider({
        providerCode: presetCode,
        providerName: providerName.trim(),
        vendor: vendor.trim(),
        baseUrl: baseUrl.trim(),
        capabilities: preset?.capabilities,
      });
      return `Registered ${providerName.trim()}.`;
    });
  }

  function addCredential(event: React.FormEvent) {
    event.preventDefault();
    const budget = credBudget.trim() === '' ? undefined : Number(credBudget);
    void run('credential', async () => {
      await httpClient.addCredential({
        providerId: credProviderId,
        credentialName: credName.trim(),
        billingMode: credMode,
        apiKey: credKey,
        monthlyBudgetUsd: budget !== undefined && Number.isFinite(budget) ? budget : undefined,
      });
      setCredName('');
      setCredKey('');
      setCredBudget('');
      return 'API key saved (encrypted at rest; the key itself is never shown again).';
    });
  }

  function toggleProvider(provider: ProviderDto) {
    void run(`provider-${provider.id}`, async () => {
      await httpClient.updateProvider(provider.id, { enabled: !provider.enabled });
      return `${provider.providerName} ${provider.enabled ? 'disabled' : 'enabled'}.`;
    });
  }

  function saveBaseUrl(provider: ProviderDto) {
    const value = urlEdit?.value.trim() ?? '';
    if (!value) return;
    void run(`url-${provider.id}`, async () => {
      await httpClient.updateProvider(provider.id, { baseUrl: value });
      setUrlEdit(null);
      return `Updated Base URL for ${provider.providerName}.`;
    });
  }

  function deleteProvider(provider: ProviderDto) {
    void run(`delete-provider-${provider.id}`, async () => {
      await httpClient.deleteProvider(provider.id);
      setDeleteConfirmId(null);
      if (urlEdit?.id === provider.id) setUrlEdit(null);
      return `Removed ${provider.providerName}. Its credentials and task routes were removed too.`;
    });
  }

  function discoverModels(provider: ProviderDto) {
    void run(`discover-${provider.id}`, async () => {
      const discovery = await httpClient.discoverModels(provider.id);
      return `${discovery.discovered} models available on ${provider.providerName}.`;
    });
  }

  function probeHealth(provider: ProviderDto) {
    void run(`health-${provider.id}`, async () => {
      const health = await httpClient.probeProviderHealth(provider.id);
      const latency = health.latencyMs != null ? ` · ${health.latencyMs} ms` : '';
      return `${provider.providerName}: ${HEALTH_LABELS[health.health as keyof typeof HEALTH_LABELS] ?? health.health}${latency}.`;
    });
  }

  function validateCredential(credential: CredentialDto) {
    void run(`validate-${credential.id}`, async () => {
      const updated = await httpClient.validateCredential(credential.id);
      const detail = updated.validationDetail ? ` — ${updated.validationDetail}` : '';
      return `${credential.credentialName}: ${VALIDATION_LABELS[updated.validationStatus as keyof typeof VALIDATION_LABELS] ?? updated.validationStatus}${detail}`;
    });
  }

  function removeCredential(credential: CredentialDto) {
    void run(`delete-${credential.id}`, async () => {
      await httpClient.deleteCredential(credential.id);
      return `Removed API key ${credential.credentialName}.`;
    });
  }

  function saveBudget(credential: CredentialDto) {
    const raw = budgetDrafts[credential.id];
    const amount = raw === undefined || raw === '' ? credential.monthlyBudgetUsd : Number(raw);
    void run(`budget-${credential.id}`, async () => {
      await httpClient.setCredentialBudget(credential.id, {
        scope: 'CREDENTIAL',
        period: 'MONTHLY',
        amount: Number.isFinite(amount) ? amount : credential.monthlyBudgetUsd,
        currency: 'USD',
      });
      return `Monthly budget for ${credential.credentialName} set to ${usd(amount)}.`;
    });
  }

  function toggleModel(model: ProviderModelDto) {
    void run(`model-${model.id}`, async () => {
      await httpClient.toggleModel(model.id, !model.enabled);
      return `${model.displayName} ${model.enabled ? 'disabled' : 'enabled'}.`;
    });
  }

  function toggleModelCapability(model: ProviderModelDto, capability: CapabilityDto) {
    const current = model.capabilities as string[];
    const next = current.includes(capability)
      ? current.filter((item) => item !== capability)
      : [...current, capability];
    if (next.length === 0) {
      setError('A model must keep at least one capability.');
      return;
    }
    void run(`cap-${model.id}`, async () => {
      const updated = await httpClient.setModelCapabilities(model.id, next);
      const source = updated.capabilitiesSource === 'CONFIGURED' ? 'set by you' : 'found automatically';
      return `${updated.displayName} capabilities: ${updated.capabilities
        .map((capability) => CAPABILITY_LABELS[capability as keyof typeof CAPABILITY_LABELS] ?? capability)
        .join(', ')} (${source}).`;
    });
  }

  function changeMapping(mapping: TaskMappingDto, modelId: string | null, fallbackModelId?: string | null) {
    const primary = modelId || null;
    const fallback = fallbackModelId === undefined ? mapping.fallbackModelId ?? null : fallbackModelId;
    void run(`mapping-${mapping.task}`, async () => {
      const updated = await httpClient.setTaskMapping({
        task: mapping.task,
        modelId: primary,
        fallbackModelId: primary ? fallback || null : null,
        timeoutSeconds: mapping.timeoutSeconds,
        maxRetries: mapping.maxRetries,
      });
      return `${TASK_LABELS[updated.task as TaskType]} → ${
        updated.modelId ? modelLabel(updated.modelId) : 'unset'
      }.`;
    });
  }

  function candidatesFor(task: TaskTypeDto): ProviderModelDto[] {
    const capability = TASK_CAPABILITY[task];
    return models.filter(
      (model) => model.enabled && (model.capabilities as string[]).includes(capability),
    );
  }

  return (
    <div className="space-y-5">
      {header}
      {error ? <ErrorBanner error={error} /> : null}
      {message ? (
        <div
          role="status"
          className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-xs text-success"
        >
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-4">
        <Panel className="px-4 py-3">
          <div className="text-xl font-semibold tracking-tight">{providers.length}</div>
          <div className="mt-1 text-[11px] text-muted">Providers</div>
        </Panel>
        <Panel className="px-4 py-3">
          <div className="text-xl font-semibold tracking-tight">{credentials.length}</div>
          <div className="mt-1 text-[11px] text-muted">API keys</div>
        </Panel>
        <Panel className="px-4 py-3">
          <div className="text-xl font-semibold tracking-tight">{models.length}</div>
          <div className="mt-1 text-[11px] text-muted">Models</div>
        </Panel>
        <Panel className="px-4 py-3">
          <div className="text-xl font-semibold tracking-tight">
            {usage ? usd(usage.estimatedCostUsd) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            Estimated spend (30d) · {usage ? usage.requests : 0} calls
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Register provider"
          subtitle={
            <span title="Built-in providers come from the adapter catalog; a custom endpoint uses the openai_compatible adapter (SSRF-validated; loopback only in the local-model profile).">
              Add an AI service. Choose a preset, or use an OpenAI-compatible endpoint to connect your
              own service.
            </span>
          }
        />
        <form onSubmit={registerProvider} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Provider template">
            <Select value={presetCode} onChange={(event) => pickPreset(event.target.value)}>
              {PROVIDER_PRESETS.map((preset) => (
                <option key={preset.providerCode} value={preset.providerCode}>
                  {preset.providerName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Provider name">
            <Input
              value={providerName}
              onChange={(event) => setProviderName(event.target.value)}
              required
              maxLength={120}
            />
          </Field>
          <Field label="Vendor">
            <Input
              value={vendor}
              onChange={(event) => setVendor(event.target.value)}
              maxLength={120}
            />
          </Field>
          <Field label="Base URL">
            <Input
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              required
              maxLength={2048}
            />
          </Field>
          <div className="flex items-end sm:col-span-2 lg:col-span-4">
            <Button type="submit" variant="primary" disabled={busy === 'register'}>
              {busy === 'register' ? 'Registering…' : 'Register provider'}
            </Button>
          </div>
        </form>
      </Panel>

      <Panel>
        <PanelHeader
          title="Providers"
          subtitle={`${providers.length} provider${providers.length === 1 ? '' : 's'} · API keys are never shown`}
        />
        <div className="overflow-x-auto px-1 pb-1">
          <table className="table-base">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Base URL</th>
                <th>Capabilities</th>
                <th>Health</th>
                <th>State</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((provider) => (
                <Fragment key={provider.id}>
                  <tr>
                    <td>
                      <div className="text-xs font-semibold">{provider.providerName}</div>
                      {provider.customEndpoint ? (
                        <div className="mt-0.5 text-[11px] text-muted">Custom endpoint</div>
                      ) : null}
                    </td>
                    <td className="max-w-[220px] text-[11px] text-muted">
                      <div className="truncate" title={provider.baseUrl}>{provider.baseUrl}</div>
                      {provider.baseUrl.includes('YOUR_ACCOUNT_ID') ? (
                        <div className="mt-0.5 text-[11px] text-warning">
                          Set your account id with <strong>Edit URL</strong>
                        </div>
                      ) : null}
                    </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {provider.supportedCapabilities.map((capability) => (
                        <Badge key={capability} tone="neutral">
                          {CAPABILITY_LABELS[capability as keyof typeof CAPABILITY_LABELS] ?? capability}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td>
                    <Badge tone={HEALTH_TONE[provider.health]}>{HEALTH_LABELS[provider.health] ?? provider.health}</Badge>
                    {provider.healthLatencyMs != null ? (
                      <div className="mt-1 text-[10px] text-muted">
                        {provider.healthLatencyMs} ms
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <Badge tone={provider.enabled ? 'success' : 'neutral'}>
                      {provider.enabled ? 'Switched on' : 'Switched off'}
                    </Badge>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Discover models for ${provider.providerName}`}
                        onClick={() => discoverModels(provider)}
                        disabled={busy === `discover-${provider.id}`}
                      >
                        Discover
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Probe health for ${provider.providerName}`}
                        onClick={() => probeHealth(provider)}
                        disabled={busy === `health-${provider.id}`}
                      >
                        Health
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Edit provider URL for ${provider.providerName}`}
                        onClick={() => setUrlEdit({ id: provider.id, value: provider.baseUrl })}
                      >
                        Edit URL
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Toggle provider ${provider.providerName}`}
                        onClick={() => toggleProvider(provider)}
                        disabled={busy === `provider-${provider.id}`}
                      >
                        {provider.enabled ? 'Disable' : 'Enable'}
                      </Button>
                      {deleteConfirmId === provider.id ? (
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={`Confirm delete provider ${provider.providerName}`}
                          onClick={() => deleteProvider(provider)}
                          disabled={busy === `delete-provider-${provider.id}`}
                        >
                          Confirm delete
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={`Delete provider ${provider.providerName}`}
                          onClick={() => setDeleteConfirmId(provider.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </td>
                  </tr>
                  {urlEdit?.id === provider.id ? (
                    <tr>
                      <td colSpan={6}>
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            saveBaseUrl(provider);
                          }}
                          className="flex flex-wrap items-end gap-2 py-1"
                        >
                          <div className="min-w-[320px] flex-1">
                            <Field
                              label={`Base URL for ${provider.providerName}`}
                              hint="Cloudflare Workers AI needs your account id in the URL: https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai"
                            >
                              <Input
                                aria-label={`Base URL for ${provider.providerName}`}
                                value={urlEdit.value}
                                onChange={(event) =>
                                  setUrlEdit({ id: provider.id, value: event.target.value })
                                }
                                maxLength={2048}
                                required
                              />
                            </Field>
                          </div>
                          <Button
                            type="submit"
                            size="sm"
                            variant="primary"
                            disabled={busy === `url-${provider.id}`}
                          >
                            {busy === `url-${provider.id}` ? 'Saving…' : 'Save URL'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setUrlEdit(null)}
                          >
                            Cancel
                          </Button>
                        </form>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="API keys"
          subtitle="Keys are encrypted at rest; only the hidden value is ever shown."
        />
        <form
          onSubmit={addCredential}
          className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <Field label="AI service">
            <Select
              value={credProviderId}
              onChange={(event) => setCredProviderId(event.target.value)}
            >
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.providerName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Key name">
            <Input
              value={credName}
              onChange={(event) => setCredName(event.target.value)}
              placeholder="Primary key"
              required
              maxLength={120}
            />
          </Field>
          <Field
            label="Who pays for it"
            hint="Use your own API key from the provider. Studio credits are not available in this installation."
          >
            <Select
              value={credMode}
              onChange={(event) => setCredMode(event.target.value as 'BYOK' | 'MANAGED')}
            >
              <option value="BYOK">Your own key (you pay your provider directly)</option>
              <option value="MANAGED">Studio credits (not available here)</option>
            </Select>
          </Field>
          <Field label="API key">
            <Input
              type="password"
              value={credKey}
              onChange={(event) => setCredKey(event.target.value)}
              placeholder="sk-…"
              required
              minLength={8}
              maxLength={4096}
            />
          </Field>
          <Field label="Monthly budget (USD)">
            <Input
              type="number"
              min={0}
              step="0.01"
              value={credBudget}
              onChange={(event) => setCredBudget(event.target.value)}
            />
          </Field>
          <div className="flex items-end sm:col-span-2 lg:col-span-5">
            <Button
              type="submit"
              variant="primary"
              disabled={busy === 'credential' || !credProviderId}
            >
              {busy === 'credential' ? 'Adding…' : 'Add API key'}
            </Button>
          </div>
        </form>
        <div className="space-y-2 p-4">
          {credentials.length === 0 ? (
            <p className="text-xs text-muted">No API keys stored for this studio yet.</p>
          ) : null}
          {credentials.map((credential) => {
            const provider = providers.find((item) => item.id === credential.providerId);
            const ratio =
              credential.monthlyBudgetUsd > 0
                ? Math.min(100, (credential.spentUsd / credential.monthlyBudgetUsd) * 100)
                : 0;
            return (
              <div key={credential.id} className="rounded-lg border border-line bg-panel2 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">
                      {credential.credentialName}
                      {provider ? (
                        <span className="text-muted"> · {provider.providerName}</span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {keyMask(credential.maskedSecret)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={VALIDATION_TONE[credential.validationStatus]}>
                      {VALIDATION_LABELS[credential.validationStatus] ?? credential.validationStatus}
                    </Badge>
                    <Badge tone={credential.billingMode === 'BYOK' ? 'primary' : 'violet'}>
                      {credential.billingMode === 'BYOK' ? 'Your own key' : 'Studio credits'}
                    </Badge>
                    <Badge tone="neutral">Key version {credential.encryptionKeyVersion}</Badge>
                  </div>
                </div>
                <div className="mt-2.5">
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="text-muted">Monthly budget</span>
                    <span className="font-medium">
                      {usd(credential.spentUsd)} / {usd(credential.monthlyBudgetUsd)}
                    </span>
                  </div>
                  <Progress value={ratio} tone={ratio > 80 ? 'warning' : 'primary'} />
                </div>
                <div className="mt-2.5 flex flex-wrap items-end gap-2">
                  <div className="w-36">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-label={`Monthly budget for ${credential.credentialName}`}
                      value={budgetDrafts[credential.id] ?? String(credential.monthlyBudgetUsd)}
                      onChange={(event) =>
                        setBudgetDrafts((drafts) => ({
                          ...drafts,
                          [credential.id]: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Save budget for ${credential.credentialName}`}
                    onClick={() => saveBudget(credential)}
                    disabled={busy === `budget-${credential.id}`}
                  >
                    Save budget
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Validate ${credential.credentialName}`}
                    onClick={() => validateCredential(credential)}
                    disabled={busy === `validate-${credential.id}`}
                  >
                    Validate
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    aria-label={`Remove ${credential.credentialName}`}
                    onClick={() => removeCredential(credential)}
                    disabled={busy === `delete-${credential.id}`}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Models and routing"
          subtitle="Pick which AI does each job. Only a model with the right capability and a tested key can be chosen."
        />
        <div className="grid gap-4 p-4 lg:grid-cols-2">
          <div className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="label-caps">
                Discovered models ({filteredModels.length === models.length ? models.length : `${filteredModels.length} of ${models.length}`})
              </div>
              <Button
                size="sm"
                variant="secondary"
                aria-expanded={modelsOpen}
                aria-controls="discovered-models"
                onClick={() => setModelsOpen((open) => !open)}
              >
                {modelsOpen ? 'Hide models' : 'Show models'}
              </Button>
            </div>
            {modelsOpen ? (
              <>
                <Input
                  aria-label="Search models"
                  placeholder="Search models…"
                  value={modelQuery}
                  onChange={(event) => {
                    setModelQuery(event.target.value);
                    setModelPage(0);
                  }}
                  className="mb-2 h-8 text-xs"
                />
                <div id="discovered-models" className="space-y-2">
                  {filteredModels.length === 0 ? (
                    <p className="text-xs text-muted">
                      {models.length === 0
                        ? 'No models discovered yet — run Discover on a provider.'
                        : 'No model matches that search.'}
                    </p>
                  ) : null}
                  {visibleModels.map((model) => (
                <div
                  key={model.id}
                  className="flex items-start gap-3 rounded-lg border border-line bg-panel2 p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold" title={model.externalModelId}>{model.displayName}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {model.capabilities.map((capability) => (
                        <Badge key={capability} tone="neutral">
                          {CAPABILITY_LABELS[capability as keyof typeof CAPABILITY_LABELS] ?? capability}
                        </Badge>
                      ))}
                      <Badge tone="violet">{model.capabilitiesSource === 'CONFIGURED' ? 'Set by you' : 'Found automatically'}</Badge>
                      {model.pricing && Object.keys(model.pricing).length > 0 ? (
                        <Badge tone="success">Price listed</Badge>
                      ) : (
                        <Badge tone="warning">No price yet</Badge>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="label-caps">Capabilities</span>
                      {CAPABILITY_OPTIONS.map((capability) => {
                        const active = (model.capabilities as string[]).includes(capability);
                        return (
                          <button
                            key={capability}
                            type="button"
                            aria-label={`${active ? 'Remove' : 'Add'} ${capability} capability for ${model.displayName}`}
                            aria-pressed={active}
                            onClick={() => toggleModelCapability(model, capability)}
                            disabled={busy === `cap-${model.id}`}
                            className={`inline-flex min-h-6 items-center rounded-md border px-2 py-1 text-[10px] font-medium transition focus:outline-none focus-ring disabled:cursor-not-allowed ${
                              active
                                ? 'border-primary/60 bg-primary/15 text-primary'
                                : 'border-line bg-panel text-muted hover:border-primary/40'
                            }`}
                          >
                            {CAPABILITY_LABELS[capability]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <Switch
                    checked={model.enabled}
                    onChange={() => toggleModel(model)}
                    label={`Toggle model ${model.displayName}`}
                  />
                </div>
              ))}
                </div>
                {filteredModels.length > MODELS_PER_PAGE ? (
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={safeModelPage === 0}
                      onClick={() => setModelPage((page) => Math.max(0, page - 1))}
                    >
                      Previous
                    </Button>
                    <span>
                      Page {safeModelPage + 1} of {modelPageCount}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={safeModelPage >= modelPageCount - 1}
                      onClick={() => setModelPage((page) => Math.min(modelPageCount - 1, page + 1))}
                    >
                      Next
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-xs text-muted">
                {models.length} models discovered. Open the list to search them and change their
                capabilities.
              </p>
            )}
          </div>
          <div className="min-w-0 overflow-x-auto">
            <div className="label-caps mb-2">Task routing</div>
            <table className="table-base">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Primary model</th>
                  <th>Backup model</th>
                  <th>Timeout / retries</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((mapping) => {
                  const candidates = candidatesFor(mapping.task);
                  const taskName = TASK_LABELS[mapping.task as TaskType] ?? mapping.task;
                  return (
                    <tr key={mapping.task}>
                      <td>
                        <div className="text-xs font-medium">{taskName}</div>
                      </td>
                      <td>
                        <Select
                          className="h-8 text-xs"
                          aria-label={`Primary model for ${taskName}`}
                          value={mapping.modelId ?? ''}
                          onChange={(event) => changeMapping(mapping, event.target.value || null)}
                        >
                          <option value="">— unset —</option>
                          {candidates.map((model) => (
                            <option key={model.id} value={model.id}>
                              {model.displayName}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td>
                        <Select
                          className="h-8 text-xs"
                          aria-label={`Backup model for ${taskName}`}
                          value={mapping.fallbackModelId ?? ''}
                          onChange={(event) =>
                            changeMapping(mapping, mapping.modelId ?? null, event.target.value || null)
                          }
                        >
                          <option value="">No backup model</option>
                          {candidates
                            .filter((model) => model.id !== mapping.modelId)
                            .map((model) => (
                              <option key={model.id} value={model.id}>
                                {model.displayName}
                              </option>
                            ))}
                        </Select>
                      </td>
                      <td className="text-[11px] text-muted">
                        {mapping.timeoutSeconds}s timeout · {retryLabel(mapping.maxRetries)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Spending limits"
            subtitle="Budgets are checked before every paid call."
          />
          <div className="pb-1">
            {budgets.length === 0 ? (
              <p className="px-4 py-4 text-xs text-muted">No spending limits configured.</p>
            ) : (
              <div className="overflow-x-auto px-1">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Applies to</th>
                      <th>Period</th>
                      <th>Spent</th>
                      <th>Limit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budgets.map((budget) => (
                      <tr key={budget.id}>
                        <td className="text-xs">{BUDGET_SCOPE_LABELS[budget.scope] ?? budget.scope}</td>
                        <td className="text-xs text-muted">
                          {BUDGET_PERIOD_LABELS[budget.period] ?? budget.period}
                        </td>
                        <td className="text-xs">{usd(budget.spent)}</td>
                        <td className="text-xs">
                          {usd(budget.amount)} {budget.currency}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Panel>
        <Panel>
          <PanelHeader
            title="Usage"
            subtitle="Estimated cost and what the provider reports are kept separate."
          />
          <div className="space-y-3 p-4 text-xs">
            {loading ? (
              <p className="text-muted">Loading provider data…</p>
            ) : usage ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <div className="label-caps">Requests</div>
                    <div className="font-semibold">{usage.requests}</div>
                  </div>
                  <div>
                    <div className="label-caps">Input tokens</div>
                    <div className="font-semibold">{usage.inputTokens}</div>
                  </div>
                  <div>
                    <div className="label-caps">Output tokens</div>
                    <div className="font-semibold">{usage.outputTokens}</div>
                  </div>
                  <div>
                    <div className="label-caps">Estimated cost</div>
                    <div className="font-semibold">{usd(usage.estimatedCostUsd)}</div>
                  </div>
                </div>
                <div className="text-[11px] text-muted">
                  Period {usage.from} → {usage.to} · provider-reported cost{' '}
                  {usage.actualCostUsd == null ? 'not available' : usd(usage.actualCostUsd)}
                </div>
                {usage.byProvider.length > 0 ? (
                  <div className="space-y-1">
                    {usage.byProvider.map((row, index) => {
                      const provider = providers.find((item) => item.id === row.providerId);
                      return (
                        <div key={index} className="flex justify-between text-[11px] text-muted">
                          <span>{provider?.providerName ?? String(row.providerId ?? '').slice(0, 8)}</span>
                          <span>
                            {String(row.requests ?? 0)} calls ·{' '}
                            {usd(Number(row.estimatedCostUsd ?? 0))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-muted">Usage summary unavailable.</p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

