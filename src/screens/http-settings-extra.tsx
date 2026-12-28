import { useEffect, useState } from 'react';
import type { SystemSettingsDto } from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Button, Field, Input, Panel, PanelHeader, Select } from '@/components/ui';

function downloadJson(fileName: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Phase 9 settings panels (T070/T072): runtime settings (AI billing mode is the only writable
 * value), workspace export/deletion with name confirmation, and the development-only reset.
 */
export function HttpSettingsRuntimePanel({
  workspaceId,
  workspaceName,
  isAdmin,
}: {
  workspaceId: string | null;
  workspaceName: string;
  isAdmin: boolean;
}) {
  const [settings, setSettings] = useState<SystemSettingsDto | null>(null);
  const [modeDraft, setModeDraft] = useState<string | null>(null);
  const mode = modeDraft ?? settings?.aiBillingMode ?? 'HYBRID';
  const [confirmName, setConfirmName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    httpClient
      .systemSettings()
      .then((result) => {
        if (active) setSettings(result);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  async function run(label: string, action: () => Promise<string | void>) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      if (result) setMessage(result);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  if (!workspaceId) {
    return null;
  }

  return (
    <>
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {error}
        </div>
      ) : null}
      {message ? (
        <div
          role="status"
          className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
        >
          {message}
        </div>
      ) : null}

      <Panel>
        <PanelHeader
          title="Runtime settings"
          subtitle="Read-only values come from the running configuration; secrets are never exposed"
        />
        <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Encryption key version">
            <div className="font-mono text-xs">{settings?.encryptionKeyVersion ?? '—'}</div>
          </Field>
          <Field label="Render worker concurrency">
            <div className="text-xs">{settings?.renderWorkerConcurrency ?? '—'}</div>
          </Field>
          <Field label="Video renderer">
            <div className="text-xs">{settings?.videoRenderer ?? '—'}</div>
          </Field>
          <Field label="Storage bucket">
            <div className="font-mono text-xs">{settings?.storageBucket ?? '—'}</div>
          </Field>
          <Field label="API mode">
            <div className="text-xs">{settings?.apiMode ?? '—'}</div>
          </Field>
          <Field label="AI billing mode">
            <Select
              aria-label="AI billing mode"
              value={mode}
              disabled={!isAdmin || busy !== null}
              onChange={(event) => setModeDraft(event.target.value)}
            >
              <option value="HYBRID">HYBRID (BYOK + managed)</option>
              <option value="BYOK_ONLY">BYOK_ONLY</option>
            </Select>
          </Field>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <span className="text-[11px] text-muted">
            {isAdmin
              ? 'Only the AI billing mode is writable at runtime.'
              : 'Only workspace administrators can change runtime settings.'}
          </span>
          <Button
            variant="primary"
            size="sm"
            disabled={!isAdmin || busy !== null}
            onClick={() =>
              void run('settings', async () => {
                const updated = await httpClient.updateAiBillingMode(mode);
                setSettings(updated);
                setModeDraft(null);
                return `AI billing mode set to ${updated.aiBillingMode}.`;
              })
            }
          >
            Save settings
          </Button>
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Workspace data"
          subtitle="Export a portable JSON document or permanently delete this workspace (name confirmation required)"
        />
        <div className="space-y-4 px-4 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!isAdmin || busy !== null}
              onClick={() =>
                void run('export', async () => {
                  const document = await httpClient.exportWorkspace(workspaceId);
                  downloadJson(`workspace-${workspaceId}.json`, document);
                  return 'Workspace export downloaded.';
                })
              }
            >
              Export workspace JSON
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!isAdmin || busy !== null}
              onClick={() =>
                void run('reset', async () => {
                  await httpClient.resetWorkspaceData();
                  return 'Development data reset.';
                })
              }
            >
              Reset development data
            </Button>
          </div>
          <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
            <Field label="Delete workspace" hint="Type the workspace name to confirm">
              <Input
                aria-label="Confirm workspace name"
                value={confirmName}
                placeholder={workspaceName}
                onChange={(event) => setConfirmName(event.target.value)}
              />
            </Field>
            <Button
              variant="danger"
              size="sm"
              disabled={!isAdmin || busy !== null || confirmName.trim() !== workspaceName}
              onClick={() =>
                void run('delete', async () => {
                  await httpClient.deleteWorkspace(workspaceId, confirmName.trim());
                  setConfirmName('');
                  return 'Workspace deleted.';
                })
              }
            >
              Delete workspace
            </Button>
          </div>
        </div>
      </Panel>
    </>

  );
}
