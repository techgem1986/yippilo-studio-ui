import { Download, KeyRound, RefreshCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import api from '@/api/client';
import { Badge, Button, Field, Input, Modal, Panel, PanelHeader, Select, Switch } from '@/components/ui';
import { downloadJson } from '@/lib/format';
import { useApp } from '@/store/app-context';

interface WorkspaceForm {
  key: string;
  name: string;
  timezone: string;
  currency: string;
}

export function SettingsScreen() {
  const { db, act, theme, toggleTheme, toast } = useApp();
  const ws = db.workspaces.find((w) => w.id === db.activeWorkspaceId) ?? db.workspaces[0];
  const wsKey = ws ? `${ws.id}:${ws.name}:${ws.timezone}:${ws.currency}` : '';
  const [draft, setDraft] = useState<WorkspaceForm>({
    key: wsKey,
    name: ws?.name ?? '',
    timezone: ws?.timezone ?? 'UTC',
    currency: ws?.currency ?? 'USD',
  });
  const [confirmReset, setConfirmReset] = useState(false);

  /** Fall back to the stored workspace when the draft belongs to a previous snapshot — no effect needed. */
  const form: WorkspaceForm =
    draft.key === wsKey ? draft : { key: wsKey, name: ws?.name ?? '', timezone: ws?.timezone ?? 'UTC', currency: ws?.currency ?? 'USD' };
  const updateForm = (patch: Partial<Pick<WorkspaceForm, 'name' | 'timezone' | 'currency'>>) => setDraft({ ...form, ...patch });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-xs text-muted">Workspace, security, appearance and local data controls</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Workspace" subtitle="FR-WS-001 · data isolated per workspace (FR-WS-004)" />
          <div className="space-y-3.5 px-4 py-4">
            <Field label="Workspace name">
              <Input value={form.name} onChange={(e) => updateForm({ name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Timezone">
                <Select value={form.timezone} onChange={(e) => updateForm({ timezone: e.target.value })}>
                  {['UTC', 'Asia/Kolkata', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles'].map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Currency">
                <Select value={form.currency} onChange={(e) => updateForm({ currency: e.target.value })}>
                  {['USD', 'EUR', 'GBP', 'INR'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={async () => {
                const result = await act('workspace', () => api.workspace.update({ name: form.name, timezone: form.timezone, currency: form.currency }));
                if (result.ok) toast('Workspace updated', 'SUCCESS');
              }}
            >
              Save workspace
            </Button>
            <div className="text-[11px] text-muted">
              {ws?.workspaceType} workspace · owner {db.user.displayName} · {db.workspaces.length} workspaces on this machine
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Security" subtitle="§10 target controls; production security is not integrated" />
          <div className="space-y-3 px-4 py-4 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <span className="flex items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 text-primary" /> Encryption key version
              </span>
              <Badge tone="primary">{db.settings.encryptionKeyVersion}</Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-muted" /> Secret handling
              </span>
              <span className="text-muted">Prototype only · no secrets or passwords persisted</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                const result = await act('rotate', () => api.settings.rotateEncryptionKey());
                if (result.ok) toast(`Demo key version changed → ${result.value}`, 'SUCCESS');
              }}
            >
              <RefreshCcw className="h-3.5 w-3.5" /> Simulate key rotation
            </Button>
            <p className="text-[11px] leading-relaxed text-muted">
              Key rotation is a UI simulation. Production encryption and password hashing require the backend and are not active here.
            </p>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Appearance" subtitle="Dark and light themes share one component system" />
          <div className="flex items-center justify-between px-4 py-4">
            <div>
              <div className="text-xs font-medium">{theme === 'dark' ? 'Dark theme' : 'Light theme'}</div>
              <div className="text-[11px] text-muted">Toggle to preview both palettes</div>
            </div>
            <Switch checked={theme === 'dark'} onChange={toggleTheme} label="Toggle theme" />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Runtime" subtitle="Local deployment profile (§9)" />
          <div className="space-y-2.5 px-4 py-4 text-[11px]">
            {[
              ['API mode', 'mock (in-browser)'],
              ['AI billing mode', db.settings.aiBillingMode],
              ['Video renderer', db.settings.videoRenderer],
              ['Storage bucket', db.settings.storageBucket],
              ['Render concurrency', String(db.settings.renderWorkerConcurrency)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between">
                <span className="text-muted">{k}</span>
                <span className="font-mono">{v}</span>
              </div>
            ))}
          </div>
        </Panel>

      </div>

      <Panel>
        <PanelHeader title="Demo data controls" subtitle="Export mock data or reset the seeded workspace; permanent workspace deletion is not implemented" />
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="max-w-xl text-[11px] leading-relaxed text-muted">
            Export contains mock data and masked placeholders only. Reset restores the demo seed; it does not delete a persisted workspace.
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => downloadJson('yippilo-studio-workspace.json', db)}>
              <Download className="h-4 w-4" /> Export JSON
            </Button>
            <Button variant="danger" onClick={() => setConfirmReset(true)}>
              <Trash2 className="h-4 w-4" /> Reset demo workspace
            </Button>
          </div>
        </div>
      </Panel>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset the demo workspace?"
        subtitle="This cannot be undone in the prototype"
        width="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                setConfirmReset(false);
                const result = await act('reset', () => api.settings.resetWorkspace());
                if (result.ok) toast('Workspace reset to the seeded demo data', 'SUCCESS');
              }}
            >
              Yes, reset everything
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-muted">Everything is replaced by the seed dataset. Your session stays signed in.</p>
      </Modal>
    </div>
  );
}
