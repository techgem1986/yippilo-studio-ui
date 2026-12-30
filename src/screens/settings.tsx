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
          <PanelHeader title="Workspace" subtitle="Each workspace keeps its own videos, series and settings." />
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
              {ws?.workspaceType === 'TEAM' ? 'Team' : 'Personal'} workspace · owner {db.user.displayName} · {db.workspaces.length}{' '}
              {db.workspaces.length === 1 ? 'workspace' : 'workspaces'} on this computer
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Security" subtitle="Demo studio: keys are masked and nothing is uploaded." />
          <div className="space-y-3 px-4 py-4 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <span className="flex items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 text-primary" /> Demo key version
              </span>
              <Badge tone="primary">{db.settings.encryptionKeyVersion}</Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-muted" /> Keys and passwords
              </span>
              <span className="text-muted">Demo only — nothing real is stored</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                const result = await act('rotate', () => api.settings.rotateEncryptionKey());
                if (result.ok) toast(`Demo key version changed → ${result.value}`, 'SUCCESS');
              }}
            >
              <RefreshCcw className="h-3.5 w-3.5" /> Rotate the demo key
            </Button>
            <p className="text-[11px] leading-relaxed text-muted">
              Rotating is a demo — it just shows how key changes would look.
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
          <PanelHeader title="Runtime" subtitle="How this studio is running." />
          <div className="space-y-2.5 px-4 py-4 text-[11px]">
            {[
              ['Mode', 'Demo (in this browser)'],
              ['Credits', db.settings.aiBillingMode === 'HYBRID' ? 'Own keys + included credits' : 'Own keys only'],
              ['Video maker', db.settings.videoRenderer === 'FFMPEG' ? 'Built in' : db.settings.videoRenderer],
              ['Media folder', db.settings.storageBucket],
              ['Videos rendered at once', String(db.settings.renderWorkerConcurrency)],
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
        <PanelHeader title="Demo data controls" subtitle="Download your studio data, or put the demo data back." />
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="max-w-xl text-[11px] leading-relaxed text-muted">
            The export contains your demo data with keys masked. Resetting puts the demo data back; your session stays signed in.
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
        subtitle="This replaces everything with the demo data."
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
