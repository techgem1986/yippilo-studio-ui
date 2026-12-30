import { Loader2, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import api from '@/api/client';
import { Badge, Button, Drawer, Progress, Switch } from '@/components/ui';
import { CAPABILITY_LABELS, HEALTH_LABELS, HEALTH_TONE, LEDGER_LABEL, VALIDATION_LABELS, VALIDATION_TONE } from '@/data/labels';
import type { Provider } from '@/data/types';
import { relative, usd } from '@/lib/format';
import { useApp } from '@/store/app-context';

export function ProviderDrawer({ provider, onClose }: { provider: Provider | null; onClose: () => void }) {
  const { db, act, toast } = useApp();
  const [validating, setValidating] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);

  if (!provider) return null;
  const activeProvider = provider;
  const credentials = db.credentials.filter((c) => c.providerId === activeProvider.id);
  const models = db.models.filter((m) => m.providerId === activeProvider.id);

  async function validate(credentialId: string) {
    setValidating(credentialId);
    const result = await act('validate', () => api.providers.validateCredential(credentialId));
    setValidating(null);
    if (result.ok) toast(result.value === 'VALID' ? 'Key works — the service answered' : 'The service rejected this key', result.value === 'VALID' ? 'SUCCESS' : 'ERROR');
  }

  async function discover() {
    setDiscovering(true);
    const count = await act('discover', () => api.providers.discoverModels(activeProvider.id));
    setDiscovering(false);
    if (count.ok) toast(`${count.value} models found for ${activeProvider.providerName}`, 'SUCCESS');
  }

  return (
    <Drawer
      open={!!provider}
      onClose={onClose}
      width="w-[520px]"
      title={provider.providerName}
      subtitle={provider.baseUrl}
      footer={
        <>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              const cred = credentials[0];
              if (cred) act('remove-cred', () => api.providers.removeCredential(cred.id));
            }}
            disabled={credentials.length === 0}
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove credential
          </Button>
          <Button variant="primary" size="sm" onClick={() => act('toggle-provider', () => api.providers.toggle(provider.id))}>
            {provider.enabled ? 'Disable provider' : 'Enable provider'}
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={HEALTH_TONE[provider.health]}>{HEALTH_LABELS[provider.health]}</Badge>
        <Badge tone="neutral">{provider.vendor}</Badge>
        <Badge tone={provider.enabled ? 'success' : 'neutral'}>{provider.enabled ? 'Switched on' : 'Switched off'}</Badge>
        <Badge tone="primary">{provider.authType === 'API_KEY' ? 'API key' : 'Sign-in'}</Badge>
        {provider.healthLatencyMs ? <span className="text-[11px] text-muted">{provider.healthLatencyMs} ms typical</span> : null}
      </div>

      <details className="mb-5 rounded-lg border border-line bg-panel2 px-3 py-2 text-[11px] text-muted">
        <summary className="cursor-pointer select-none font-medium text-fg">Advanced</summary>
        <dl className="mt-2 space-y-1">
          <div className="flex justify-between gap-3">
            <dt>Service code</dt>
            <dd className="truncate font-mono text-[10px]">{provider.providerCode}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Web address</dt>
            <dd className="max-w-[300px] truncate font-mono text-[10px]">{provider.baseUrl}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Keys on file</dt>
            <dd>{credentials.filter((c) => c.enabled).length}</dd>
          </div>
        </dl>
      </details>

      <section className="mb-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Keys</h3>
          <span className="text-[11px] text-muted">Keys are always shown masked</span>
        </div>
        <div className="space-y-2">
          {credentials.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel2 px-3 py-4 text-center text-xs text-muted">No key connected yet.</div>
          ) : null}
          {credentials.map((cred) => (
            <div key={cred.id} className="rounded-lg border border-line bg-panel2 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{cred.credentialName}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-muted">{cred.maskedSecret}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge tone={VALIDATION_TONE[cred.validationStatus]}>{VALIDATION_LABELS[cred.validationStatus]}</Badge>
                  <Badge tone={cred.billingMode === 'BYOK' ? 'primary' : 'violet'}>{LEDGER_LABEL[cred.billingMode]}</Badge>
                </div>
              </div>

              <div className="mt-2.5">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-muted">Monthly budget</span>
                  <span className="font-medium">
                    {usd(cred.spentUsd)} / {usd(cred.monthlyBudgetUsd, 0)}
                  </span>
                </div>
                <Progress
                  value={(cred.spentUsd / Math.max(1, cred.monthlyBudgetUsd)) * 100}
                  tone={cred.spentUsd / Math.max(1, cred.monthlyBudgetUsd) > 0.8 ? 'warning' : 'primary'}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-[11px] text-muted">
                  {cred.lastValidatedAt ? `last tested ${relative(cred.lastValidatedAt)}` : 'never tested'}
                </span>
                <Button size="sm" variant="secondary" onClick={() => validate(cred.id)} disabled={validating === cred.id}>
                  {validating === cred.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  Test key
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Models ({models.length})</h3>
          <Button size="sm" variant="secondary" onClick={discover} disabled={discovering}>
            {discovering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Find models
          </Button>
        </div>
        <div className="space-y-2">
          {models.map((model) => (
            <div key={model.id} className="flex items-start gap-3 rounded-lg border border-line bg-panel2 p-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold">{model.displayName}</div>
                <div className="truncate font-mono text-[10px] text-muted">{model.externalModelId}</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {model.capabilities.map((cap) => (
                    <Badge key={cap} tone="neutral">
                      {CAPABILITY_LABELS[cap]}
                    </Badge>
                  ))}
                </div>
                <div className="mt-1.5 text-[11px] text-muted">
                  {model.pricing.perImage !== undefined
                    ? `${usd(model.pricing.perImage, 3)} / image`
                    : model.pricing.perSecond !== undefined
                      ? `${usd(model.pricing.perSecond, 2)} / second`
                      : model.pricing.per1kChars !== undefined
                        ? `${usd(model.pricing.per1kChars, 2)} / 1k chars`
                        : model.pricing.perMinute !== undefined
                          ? `${usd(model.pricing.perMinute, 4)} / minute`
                          : `${usd(model.pricing.inputPer1k ?? 0, 2)} per 1M input · ${usd(model.pricing.outputPer1k ?? 0, 2)} per 1M output`}
                  {' · '}
                  {model.latencyMs} ms typical
                </div>
              </div>
              <Switch checked={model.enabled} onChange={() => act('toggle-model', () => api.models.toggle(model.id))} label={`Toggle ${model.displayName}`} />
            </div>
          ))}
          {models.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel2 px-3 py-4 text-center text-xs text-muted">No models found yet.</div>
          ) : null}
        </div>
      </section>

    </Drawer>
  );
}
