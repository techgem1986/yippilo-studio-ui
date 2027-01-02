import { useEffect, useState } from 'react';
import type { MediaDeliveryConfigDto, SocialOAuthAppDto, SystemSettingsDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Field, Input, Panel, PanelHeader, Select } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { MEDIA_DELIVERY_MODES } from '@/data/platforms';
import { useSession } from '@/screens/session-context';

type ProviderKey = 'google' | 'meta';

/** Runtime values from the backend that need creator-facing labels (no raw enum on screen). */
const RENDERER_LABELS: Record<string, string> = { FFMPEG: 'FFmpeg' };
const RUNTIME_ROLE_LABELS: Record<string, string> = {
  API: 'API server',
  WORKER: 'Background worker',
  LOCAL: 'Local',
  TEST: 'Test',
};

/** Admin Settings (persona 2, /admin/settings): runtime settings, OAuth apps, media delivery, dev reset. */
export function AdminSettingsScreen() {
  const { systemInfo } = useSession();
  const [settings, setSettings] = useState<SystemSettingsDto | null>(null);
  const [billingMode, setBillingMode] = useState('HYBRID');
  const [qualityGateEnabled, setQualityGateEnabled] = useState(true);
  const [oauthApps, setOauthApps] = useState<SocialOAuthAppDto[]>([]);
  const [oauthForm, setOauthForm] = useState<Record<ProviderKey, { clientId: string; clientSecret: string }>>({
    google: { clientId: '', clientSecret: '' },
    meta: { clientId: '', clientSecret: '' },
  });
  const [delivery, setDelivery] = useState<MediaDeliveryConfigDto | null>(null);
  const [deliveryMode, setDeliveryMode] = useState('TEMPORARY_SIGNED_HOSTING');
  const [deliveryBaseUrl, setDeliveryBaseUrl] = useState('');
  const [deliveryTtl, setDeliveryTtl] = useState('900');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([httpClient.systemSettings(), httpClient.listSocialOAuthApps(), httpClient.getMediaDelivery()])
      .then(([runtime, apps, config]) => {
        if (!active) return;
        setSettings(runtime);
        setBillingMode(runtime.aiBillingMode);
        setQualityGateEnabled(runtime.qualityGateEnabled);
        setOauthApps(apps);
        setDelivery(config);
        setDeliveryMode(config.mode);
        setDeliveryBaseUrl(config.publicBaseUrl ?? '');
        setDeliveryTtl(String(config.signedUrlTtlSeconds));
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(toErrorBanner(err));
      });
    return () => {
      active = false;
    };
  }, []);

  async function run(key: string, action: () => Promise<string | null>) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      const message = await action();
      if (message) setNotice(message);
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(null);
    }
  }

  function saveBillingMode() {
    void run('billing', async () => {
      const updated = await httpClient.updateAiBillingMode(billingMode);
      setSettings(updated);
      return 'AI billing mode saved.';
    });
  }

  function saveQualityGate() {
    void run('quality', async () => {
      setSettings(await httpClient.updateQualityGate(qualityGateEnabled));
      return 'Quality gate setting saved.';
    });
  }

  function saveOAuth(provider: ProviderKey) {
    void run(`oauth-${provider}`, async () => {
      const form = oauthForm[provider];
      await httpClient.saveSocialOAuthApp(provider, { clientId: form.clientId.trim(), clientSecret: form.clientSecret });
      setOauthApps(await httpClient.listSocialOAuthApps());
      setOauthForm({ ...oauthForm, [provider]: { clientId: '', clientSecret: '' } });
      return `${provider === 'google' ? 'Google' : 'Meta'} OAuth app saved.`;
    });
  }

  function clearOAuth(provider: ProviderKey) {
    void run(`clear-${provider}`, async () => {
      setOauthApps(await httpClient.clearSocialOAuthApp(provider));
      return `${provider === 'google' ? 'Google' : 'Meta'} OAuth app removed.`;
    });
  }

  function saveDelivery() {
    void run('delivery', async () => {
      const updated = await httpClient.updateMediaDelivery({
        mode: deliveryMode as MediaDeliveryConfigDto['mode'],
        publicBaseUrl: deliveryBaseUrl.trim() || null,
        signedUrlTtlSeconds: Number(deliveryTtl) || 900,
      });
      setDelivery(updated);
      return 'Media delivery settings saved.';
    });
  }

  function devReset() {
    void run('reset', async () => {
      await httpClient.resetWorkspaceData();
      return 'Development data reset.';
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Admin Settings</h1>
        <p className="mt-1 text-xs text-muted">Platform-wide configuration applied to every user account.</p>
      </div>
      {error ? <ErrorBanner error={error} /> : null}
      {notice ? <div role="status" className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-xs text-success">{notice}</div> : null}

      <Panel>
        <PanelHeader title="Runtime settings" subtitle="Read-only deployment values and the AI billing mode" />
        <div className="px-4 py-4">
          <dl className="grid gap-3 text-xs sm:grid-cols-3">
            <div><dt className="text-muted">Encryption key version</dt><dd className="mt-0.5 font-semibold">{settings?.encryptionKeyVersion ?? '…'}</dd></div>
            <div><dt className="text-muted">Render concurrency</dt><dd className="mt-0.5 font-semibold">{settings?.renderWorkerConcurrency ?? '…'}</dd></div>
            <div><dt className="text-muted">Video renderer</dt><dd className="mt-0.5 font-semibold">{settings ? RENDERER_LABELS[settings.videoRenderer] ?? settings.videoRenderer : '…'}</dd></div>
            <div><dt className="text-muted">Storage bucket</dt><dd className="mt-0.5 font-semibold break-all">{settings?.storageBucket ?? '…'}</dd></div>
            <div><dt className="text-muted">API mode</dt><dd className="mt-0.5 font-semibold">{settings?.apiMode ?? '…'}</dd></div>
            <div><dt className="text-muted">Runtime role</dt><dd className="mt-0.5 font-semibold">{systemInfo?.runtimeRole ? RUNTIME_ROLE_LABELS[systemInfo.runtimeRole.toUpperCase()] ?? systemInfo.runtimeRole : '…'}</dd></div>
          </dl>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field
              label="AI billing mode"
              hint="Own key or studio credits: creators can use their own API key or studio credits. Own key only: creators must use their own API key."
            >
              <Select value={billingMode} onChange={(e) => setBillingMode(e.target.value)}>
                <option value="HYBRID">Own key or studio credits</option>
                <option value="BYOK_ONLY">Own key only</option>
              </Select>
            </Field>
            <div className="flex items-end">
              <Button variant="primary" size="sm" onClick={saveBillingMode} disabled={busy === 'billing'}>
                {busy === 'billing' ? 'Saving…' : 'Save billing mode'}
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Video quality gate" subtitle="Control whether quality findings can hold automatic publishing." />
        <div className="space-y-3 px-4 py-4 text-xs">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={qualityGateEnabled} onChange={(event) => setQualityGateEnabled(event.target.checked)} />
            Block publishing when quality checks fail
          </label>
          <p className="text-muted">When off, quality findings are still recorded but do not block publishing.</p>
          <Button size="sm" variant="primary" onClick={saveQualityGate} disabled={!settings || busy !== null}>
            {busy === 'quality' ? 'Saving…' : 'Save quality gate'}
          </Button>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Social OAuth apps" subtitle="One Google and one Meta app serve every user account" />
        <div className="space-y-4 px-4 py-4">
          {(['google', 'meta'] as ProviderKey[]).map((provider) => {
            const app = oauthApps.find((item) => item.provider === provider);
            const form = oauthForm[provider];
            return (
              <div key={provider} className="rounded-lg border border-line bg-panel2 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">{provider === 'google' ? 'Google (YouTube)' : 'Meta (Facebook, Instagram)'}</span>
                  <Badge tone={app?.secretConfigured ? 'success' : 'neutral'} title={app ? `Source: ${app.source.toLowerCase()}` : undefined}>
                    {app?.secretConfigured ? 'Configured' : 'Not configured'}
                  </Badge>
                </div>
                {app?.clientId ? <div className="mt-1 break-all text-[11px] text-muted">Client ID: {app.clientId}</div> : null}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Field label="Client ID">
                    <Input value={form.clientId} onChange={(e) => setOauthForm({ ...oauthForm, [provider]: { ...form, clientId: e.target.value } })} />
                  </Field>
                  <Field label="Client secret">
                    <Input type="password" value={form.clientSecret} onChange={(e) => setOauthForm({ ...oauthForm, [provider]: { ...form, clientSecret: e.target.value } })} />
                  </Field>
                </div>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="primary" disabled={busy !== null || !form.clientId.trim() || !form.clientSecret} onClick={() => saveOAuth(provider)}>
                    Save {provider === 'google' ? 'Google' : 'Meta'} app
                  </Button>
                  {app?.secretConfigured ? (
                    <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => clearOAuth(provider)}>Remove</Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Media delivery"
          subtitle="How rendered videos reach the social platforms"
          action={delivery ? <Badge tone={delivery.ready ? 'success' : 'warning'}>{delivery.ready ? 'Ready' : 'Not ready'}</Badge> : null}
        />
        <div className="px-4 py-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Mode">
              <Select value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value)}>
                {MEDIA_DELIVERY_MODES.map((mode) => (
                  <option key={mode.id} value={mode.id}>{mode.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Public base URL" hint="https URL for direct public delivery">
              <Input value={deliveryBaseUrl} onChange={(e) => setDeliveryBaseUrl(e.target.value)} placeholder="https://cdn.example.com" />
            </Field>
            <Field label="Link lifetime (seconds)" hint="How long a private video link stays valid.">
              <Input type="number" min={60} max={86400} value={deliveryTtl} onChange={(e) => setDeliveryTtl(e.target.value)} />
            </Field>
          </div>
          {delivery ? <p className="mt-2 text-[11px] text-muted">{delivery.detail}</p> : null}
          <div className="mt-3">
            <Button variant="primary" size="sm" onClick={saveDelivery} disabled={busy === 'delivery'}>
              {busy === 'delivery' ? 'Saving…' : 'Save media delivery'}
            </Button>
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Development reset" subtitle="Available in local/test profiles only — clears account content" />
        <div className="px-4 py-4">
          <Button variant="danger" size="sm" onClick={devReset} disabled={busy === 'reset'}>
            {busy === 'reset' ? 'Resetting…' : 'Reset development data'}
          </Button>
        </div>
      </Panel>
    </div>
  );
}

