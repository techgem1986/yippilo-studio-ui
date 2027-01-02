import { useEffect, useState } from 'react';
import type { FirebaseStorageDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Field, Input, Panel, PanelHeader } from '@/components/ui';
import type { BannerError } from '@/components/ui';

/** Firebase Storage where videos wait while Instagram or Facebook downloads them. */
export function FirebaseStoragePanel() {
  const [setting, setSetting] = useState<FirebaseStorageDto | null>(null);
  const [bucket, setBucket] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    httpClient
      .getFirebaseStorage()
      .then((loaded) => {
        if (!active) return;
        setSetting(loaded);
        setBucket(loaded.bucket ?? '');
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
      const saved = await httpClient.saveFirebaseStorage({ serviceAccountJson: key, bucket: bucket.trim() });
      setSetting(saved);
      setBucket(saved.bucket ?? '');
      setKey('');
      return 'Firebase Storage verified and saved.';
    });

  const remove = () =>
    run(async () => {
      await httpClient.clearFirebaseStorage();
      setSetting({ configured: false });
      setBucket('');
      setKey('');
      return 'Firebase Storage removed.';
    });

  return (
    <Panel>
      <PanelHeader
        title="Firebase Storage"
        subtitle="Needed to publish to Instagram and Facebook. Videos are deleted after publishing."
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
          Turn on Storage in the Firebase console, then use a service account with the Storage Object Admin role
          (Project settings → Service accounts → Generate new private key).
        </p>
        <Field label="Storage bucket">
          <Input value={bucket} placeholder="project-id.firebasestorage.app" onChange={(e) => setBucket(e.target.value)} />
        </Field>
        <Field label="Firebase service account key (JSON)">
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
            disabled={busy || !bucket.trim() || (!key.trim() && !setting?.configured)}
            onClick={() => void save()}
          >
            Save Firebase Storage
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
