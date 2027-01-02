import { useEffect, useState } from 'react';
import type { QualityGateSettingsDto, SocialOAuthAppDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { FirebaseStoragePanel } from '@/components/admin/firebase-storage';
import { GoogleCloudBillingPanel } from '@/components/admin/google-cloud-billing';
import { Badge, Button, ErrorBanner, Field, Input, Panel, PanelHeader } from '@/components/ui';
import type { BannerError } from '@/components/ui';

type ProviderKey = 'google' | 'meta';

/** Admin Settings contains only configurable quality-gate, social OAuth, publishing storage and Google billing settings. */
export function AdminSettingsScreen() {
  const [qualityGate, setQualityGate] = useState<QualityGateSettingsDto | null>(null);
  const [oauthApps, setOauthApps] = useState<SocialOAuthAppDto[]>([]);
  const [oauthForm, setOauthForm] = useState<Record<ProviderKey, { clientId: string; clientSecret: string }>>({
    google: { clientId: '', clientSecret: '' },
    meta: { clientId: '', clientSecret: '' },
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([httpClient.getQualityGate(), httpClient.listSocialOAuthApps()])
      .then(([qualityGateSettings, apps]) => {
        if (!active) return;
        setQualityGate(qualityGateSettings);
        setOauthApps(apps);
        setOauthForm((current) => ({
          google: {
            ...current.google,
            clientId: apps.find((app) => app.provider === 'google')?.clientId ?? '',
          },
          meta: {
            ...current.meta,
            clientId: apps.find((app) => app.provider === 'meta')?.clientId ?? '',
          },
        }));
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

  function saveQualityGate() {
    void run('quality', async () => {
      if (!qualityGate) return null;
      setQualityGate(await httpClient.updateQualityGate(qualityGate.qualityGateEnabled));
      return 'Quality gate setting saved.';
    });
  }

  function saveOAuth(provider: ProviderKey) {
    void run(`oauth-${provider}`, async () => {
      const form = oauthForm[provider];
      await httpClient.saveSocialOAuthApp(provider, { clientId: form.clientId.trim(), clientSecret: form.clientSecret });
      const apps = await httpClient.listSocialOAuthApps();
      setOauthApps(apps);
      setOauthForm((current) => ({
        ...current,
        [provider]: {
          clientId: apps.find((app) => app.provider === provider)?.clientId ?? form.clientId.trim(),
          clientSecret: '',
        },
      }));
      return `${provider === 'google' ? 'Google' : 'Meta'} OAuth app saved.`;
    });
  }

  function clearOAuth(provider: ProviderKey) {
    void run(`clear-${provider}`, async () => {
      setOauthApps(await httpClient.clearSocialOAuthApp(provider));
      setOauthForm((current) => ({ ...current, [provider]: { clientId: '', clientSecret: '' } }));
      return `${provider === 'google' ? 'Google' : 'Meta'} OAuth app removed.`;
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
        <PanelHeader title="Video quality gate" subtitle="Control whether quality findings can hold automatic publishing." />
        <div className="space-y-3 px-4 py-4 text-xs">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={qualityGate?.qualityGateEnabled ?? false}
              disabled={!qualityGate || busy !== null}
              onChange={() => setQualityGate((current) => current
                ? { qualityGateEnabled: !current.qualityGateEnabled }
                : current)}
            />
            Block publishing when quality checks fail
          </label>
          <p className="text-muted">When off, quality findings are still recorded but do not block publishing.</p>
          <Button size="sm" variant="primary" onClick={saveQualityGate} disabled={!qualityGate || busy !== null}>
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
                    <Input
                      type="password"
                      value={form.clientSecret}
                      placeholder={app?.secretConfigured ? 'Stored securely; leave blank to keep' : 'Required'}
                      onChange={(e) => setOauthForm({ ...oauthForm, [provider]: { ...form, clientSecret: e.target.value } })}
                    />
                  </Field>
                </div>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="primary" disabled={busy !== null || !form.clientId.trim() || (!form.clientSecret && !app?.secretConfigured)} onClick={() => saveOAuth(provider)}>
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

      <FirebaseStoragePanel />

      <GoogleCloudBillingPanel />
    </div>
  );
}

