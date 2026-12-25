import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import api from '@/api/client';
import { Badge, Button, Field, Input, Modal, Select } from '@/components/ui';
import { CAPABILITY_LABELS } from '@/data/labels';
import { ALL_CAPABILITIES, PROVIDER_PRESETS } from '@/data/provider-presets';
import type { BillingMode, Capability } from '@/data/types';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

export function AddProviderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { act, toast } = useApp();
  const [step, setStep] = useState(1);
  const [presetIdx, setPresetIdx] = useState(0);
  const [name, setName] = useState(PROVIDER_PRESETS[0].providerName);
  const [baseUrl, setBaseUrl] = useState(PROVIDER_PRESETS[0].baseUrl);
  const [vendor, setVendor] = useState(PROVIDER_PRESETS[0].vendor);
  const [apiKey, setApiKey] = useState('');
  const [billingMode, setBillingMode] = useState<BillingMode>('BYOK');
  const [budget, setBudget] = useState(50);
  const [capabilities, setCapabilities] = useState<Capability[]>(PROVIDER_PRESETS[0].capabilities);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);

  function pickPreset(index: number) {
    setPresetIdx(index);
    const p = PROVIDER_PRESETS[index];
    setName(p.providerName);
    setBaseUrl(p.baseUrl);
    setVendor(p.vendor);
    setCapabilities(p.capabilities);
    setVerified(false);
  }

  function reset() {
    setStep(1);
    setApiKey('');
    setVerified(false);
  }

  async function finish() {
    const provider = await act('add-provider', async () => {
      const created = await api.providers.add({
        providerName: name,
        providerCode: PROVIDER_PRESETS[presetIdx].providerCode,
        vendor,
        baseUrl,
        apiKey,
        billingMode,
        capabilities,
        monthlyBudgetUsd: budget,
      });
      await api.providers.discoverModels(created.id);
      return created;
    });
    if (provider.ok) {
      toast(`${name} registered with ${capabilities.length} capabilities`, 'SUCCESS');
      reset();
      onClose();
    }
  }

  function verify() {
    setVerifying(true);
    window.setTimeout(() => {
      setVerifying(false);
      setVerified(true);
    }, 800);
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Add AI provider"
      subtitle="FR-AI-001…FR-AI-006 · registry entry, demo credential placeholder, model discovery"
      width="max-w-2xl"
      footer={
        <>
          {step > 1 ? (
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          ) : null}
          {step < 3 ? (
            <Button variant="primary" onClick={() => setStep((s) => s + 1)} disabled={step === 2 && apiKey.trim().length < 8}>
              Continue
            </Button>
          ) : (
            <Button variant="primary" onClick={finish} disabled={!verified}>
              Save provider
            </Button>
          )}
        </>
      }
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-muted">
          {['Provider', 'Credentials', 'Capabilities'].map((label, i) => (
            <span key={label} className="flex items-center gap-2">
              <span
                className={cn(
                  'grid h-5 w-5 place-items-center rounded-full border text-[10px] font-semibold',
                  step > i ? 'border-primary/60 bg-primary/15 text-primary' : 'border-line text-muted',
                )}
              >
                {i + 1}
              </span>
              {label}
              {i < 2 ? <span className="text-line">→</span> : null}
            </span>
          ))}
        </div>
        <Badge tone="primary">Step {step} of 3</Badge>
      </div>

      {step === 1 ? (
        <div className="space-y-4">
          <Field label="Provider template" hint="Only capabilities the adapter truly supports are registered (capability-based interfaces, §5.4).">
            <Select value={presetIdx} onChange={(e) => pickPreset(Number(e.target.value))}>
              {PROVIDER_PRESETS.map((p, i) => (
                <option key={p.providerCode} value={i}>
                  {p.providerName} · {p.vendor}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Display name">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Vendor">
              <Input value={vendor} onChange={(e) => setVendor(e.target.value)} />
            </Field>
          </div>
          <Field label="Base URL" hint="Custom URLs are checked against SSRF rules before use (§10.2).">
            <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </Field>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <Field label="API key" hint="Prototype only: the mock keeps a masked placeholder and does not persist or encrypt this key.">
            <Input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-…" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Billing mode">
              <Select value={billingMode} onChange={(e) => setBillingMode(e.target.value as BillingMode)}>
                <option value="BYOK">BYOK — your own provider account</option>
                <option value="MANAGED">Platform-managed credits</option>
              </Select>
            </Field>
            <Field label="Monthly budget (USD)">
              <Input type="number" min={0} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
            </Field>
          </div>
          <div className="flex items-start gap-2 rounded-lg border border-line bg-panel2 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            <span>
              Managed mode routes generation through the authenticated remote gateway — platform master keys are never embedded in the
              local application (§3.1).
            </span>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <div>
            <div className="label-caps mb-2">Supported capabilities</div>
            <div className="flex flex-wrap gap-2">
              {ALL_CAPABILITIES.map((cap) => {
                const on = capabilities.includes(cap);
                return (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setCapabilities((prev) => (on ? prev.filter((c) => c !== cap) : [...prev, cap]))}
                    className={cn(
                      'rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
                      on ? 'border-primary/60 bg-primary/15 text-primary' : 'border-line bg-panel2 text-muted hover:text-fg',
                    )}
                  >
                    {CAPABILITY_LABELS[cap]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-line bg-panel2 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium">{name}</span>
              <Badge tone={billingMode === 'BYOK' ? 'primary' : 'violet'}>{billingMode}</Badge>
            </div>
            <div className="mt-1 font-mono text-[11px] text-muted">{baseUrl}</div>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-muted">
              <span>Key: {'•'.repeat(8)}{apiKey.slice(-4) || '····'}</span>
              <span>Budget: ${budget}/mo</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={verify} disabled={verifying || verified}>
              {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {verified ? 'Demo check passed' : verifying ? 'Simulating check…' : 'Simulate connection test'}
            </Button>
            {verified ? (
              <span className="flex items-center gap-1.5 text-xs text-success">
                <CheckCircle2 className="h-4 w-4" /> Endpoint reachable · key accepted
              </span>
            ) : (
              <span className="text-[11px] text-muted">Models are discovered after the provider is saved.</span>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
