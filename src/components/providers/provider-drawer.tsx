import { Loader2, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import api from '@/api/client';
import { Badge, Button, Drawer, Progress, Switch } from '@/components/ui';
import { CAPABILITY_LABELS, HEALTH_TONE, VALIDATION_TONE } from '@/data/labels';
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
    if (result.ok) toast(result.value === 'VALID' ? 'Credential valid — provider healthy' : 'Credential rejected by the provider', result.value === 'VALID' ? 'SUCCESS' : 'ERROR');
  }

  async function discover() {
    setDiscovering(true);
    const count = await act('discover', () => api.providers.discoverModels(activeProvider.id));
    setDiscovering(false);
    if (count.ok) toast(`${count.value} models available on ${activeProvider.providerName}`, 'SUCCESS');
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
        <Badge tone={HEALTH_TONE[provider.health]}>{provider.health}</Badge>
        <Badge tone="neutral">{provider.vendor}</Badge>
        <Badge tone={provider.enabled ? 'success' : 'neutral'}>{provider.enabled ? 'ENABLED' : 'DISABLED'}</Badge>
        <Badge tone="primary">{provider.authType}</Badge>
        {provider.healthLatencyMs ? <span className="text-[11px] text-muted">{provider.healthLatencyMs} ms p50</span> : null}
      </div>

      <section className="mb-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Credentials</h3>
          <span className="text-[11px] text-muted">secrets masked in every response</span>
        </div>
        <div className="space-y-2">
          {credentials.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel2 px-3 py-4 text-center text-xs text-muted">No credentials registered.</div>
          ) : null}
          {credentials.map((cred) => (
            <div key={cred.id} className="rounded-lg border border-line bg-panel2 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{cred.credentialName}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-muted">{cred.maskedSecret}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge tone={VALIDATION_TONE[cred.validationStatus]}>{cred.validationStatus}</Badge>
                  <Badge tone={cred.billingMode === 'BYOK' ? 'primary' : 'violet'}>{cred.billingMode}</Badge>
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
                  key {cred.encryptionKeyVersion} · {cred.lastValidatedAt ? `validated ${relative(cred.lastValidatedAt)}` : 'never validated'}
                </span>
                <Button size="sm" variant="secondary" onClick={() => validate(cred.id)} disabled={validating === cred.id}>
                  {validating === cred.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  Validate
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
            Discover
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
                          : `${usd(model.pricing.inputPer1k ?? 0, 2)} in · ${usd(model.pricing.outputPer1k ?? 0, 2)} out / 1M`}
                  {' · '}
                  {model.latencyMs} ms
                </div>
              </div>
              <Switch checked={model.enabled} onChange={() => act('toggle-model', () => api.models.toggle(model.id))} label={`Toggle ${model.displayName}`} />
            </div>
          ))}
          {models.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel2 px-3 py-4 text-center text-xs text-muted">No models discovered yet.</div>
          ) : null}
        </div>
      </section>

    </Drawer>
  );
}
