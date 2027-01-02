import { useEffect, useState } from 'react';
import type { GoogleCloudBillingDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Field, Input, Panel, PanelHeader } from '@/components/ui';
import type { BannerError } from '@/components/ui';

/** Service account and BigQuery export used for Gemini and Cloud Vision billing reports. */
export function GoogleCloudBillingPanel() {
  const [setting, setSetting] = useState<GoogleCloudBillingDto | null>(null);
  const [exportTable, setExportTable] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    httpClient
      .getGoogleCloudBilling()
      .then((loaded) => {
        if (!active) return;
        setSetting(loaded);
        setExportTable(loaded.exportTable ?? '');
      })
      .catch((err: unknown) => {
        if (active) setError(toErrorBanner(err));
      });
    return () => {
      active = false;
    };
  }, []);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setNotice(await action());
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    run(async () => {
      setSetting(await httpClient.saveGoogleCloudBilling({ serviceAccountJson: key, exportTable: exportTable.trim() }));
      setKey('');
      return 'Google Cloud billing saved.';
    });

  const remove = () =>
    run(async () => {
      await httpClient.clearGoogleCloudBilling();
      setSetting({ configured: false });
      setExportTable('');
      setKey('');
      return 'Google Cloud billing removed.';
    });

  return (
    <Panel>
      <PanelHeader
        title="Google Cloud billing"
        subtitle="Needed for Gemini and Cloud Vision billing on the Usage Dashboard; API keys can't read it."
        action={
          <Badge tone={setting?.configured ? 'success' : 'neutral'}>
            {setting?.configured ? 'Configured' : 'Not configured'}
          </Badge>
        }
      />
      <div className="space-y-3 px-4 py-4 text-xs">
        {error ? <ErrorBanner error={error} /> : null}
        {notice ? <p role="status" className="text-success">{notice}</p> : null}
        <p className="text-muted">
          Enable the Cloud Billing export to BigQuery, then create a service account with BigQuery Job User on its
          project and BigQuery Data Viewer on the export dataset.
        </p>
        <Field label="Billing export table">
          <Input
            value={exportTable}
            placeholder="project-id.dataset.gcp_billing_export_v1_XXXXXX"
            onChange={(e) => setExportTable(e.target.value)}
          />
        </Field>
        <Field label="Service account key (JSON)">
          <textarea
            className="h-28 w-full rounded-lg border border-line bg-panel px-3 py-2 font-mono text-[11px]"
            value={key}
            spellCheck={false}
            autoComplete="off"
            placeholder={setting?.configured ? 'Stored securely; leave blank to keep' : 'Paste the key file contents'}
            onChange={(e) => setKey(e.target.value)}
          />
        </Field>
        {setting?.clientEmail ? <p className="break-all text-[11px] text-muted">Service account: {setting.clientEmail}</p> : null}
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={busy || !exportTable.trim() || (!key.trim() && !setting?.configured)}
            onClick={() => void save()}
          >
            Save Google Cloud billing
          </Button>
          {setting?.configured ? (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void remove()}>
              Remove
            </Button>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}
