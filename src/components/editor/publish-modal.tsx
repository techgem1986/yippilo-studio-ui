import { CalendarPlus, CheckCircle2, Link2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/api/client';
import { Button, Field, Modal, Textarea } from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import type { VideoProject } from '@/data/types';
import { toLocalInput } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

const defaultSchedule = () => {
  const d = new Date(Date.now() + 86_400_000);
  d.setHours(9, 0, 0, 0);
  return toLocalInput(d.toISOString());
};

export function PublishModal({ video, open, onClose }: { video: VideoProject; open: boolean; onClose: () => void }) {
  const { db, act, toast, isBusy } = useApp();
  const [selected, setSelected] = useState<string[]>([]);
  const [caption, setCaption] = useState(video.title);
  const [scheduledAt, setScheduledAt] = useState(defaultSchedule);
  const [requireApproval, setRequireApproval] = useState(true);

  const accounts = db.socialAccounts;
  const usable = accounts.filter((a) => a.authorizationStatus === 'CONNECTED');
  const blocked = accounts.filter((a) => a.authorizationStatus !== 'CONNECTED');
  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  async function submit() {
    if (selected.length === 0) {
      toast('Pick at least one destination account', 'WARNING');
      return;
    }
    const scheduleDate = new Date(scheduledAt);
    if (Number.isNaN(scheduleDate.getTime())) {
      toast('Enter a valid publish date and time', 'WARNING');
      return;
    }
    const iso = scheduleDate.toISOString();
    const action = await act('schedule-publish', async () => {
      const created: string[] = [];
      const failed: string[] = [];
      for (const socialAccountId of selected) {
        try {
          const job = await api.publishing.create({ videoProjectId: video.id, socialAccountId, scheduledAt: iso, caption, requireApproval });
          created.push(job.id);
        } catch (error) {
          failed.push(error instanceof Error ? error.message : 'Unknown error');
        }
      }
      return { created, failed };
    });
    if (!action.ok) return;
    const result = action.value;
    if (result.created.length > 0) {
      toast(`${result.created.length} publishing job${result.created.length > 1 ? 's' : ''} created${requireApproval ? ' · awaiting approval' : ' · scheduled'}`, 'SUCCESS');
      setSelected([]);
      onClose();
    }
    if (result.failed.length > 0) toast(result.failed[0], 'ERROR');
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="max-w-xl"
      title="Schedule publishing"
      subtitle={`POST /publishing/jobs · ${video.title}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={isBusy('schedule-publish') || usable.length === 0}>
            <CalendarPlus className="h-4 w-4" /> Create publishing job{selected.length > 1 ? 's' : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {accounts.length === 0 ? (
          <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-3 text-[11px] leading-relaxed text-warning">
            No social accounts are connected yet.{' '}
            <Link to="/platforms" className="underline">
              Onboard a platform
            </Link>{' '}
            to schedule publishing.
                </div>
        ) : (
          <div>
            <div className="label-caps mb-2">Destinations</div>
            <div className="space-y-1.5">
              {usable.map((account) => {
                const on = selected.includes(account.id);
                const meta = PLATFORM_META[account.platform];
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => toggle(account.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition',
                      on ? 'border-primary/60 bg-primary/10' : 'border-line bg-panel2 hover:border-primary/40',
                    )}
                  >
                    <span
                      className="grid h-4 w-4 shrink-0 place-items-center rounded border"
                      style={{ borderColor: on ? meta.accent : 'hsl(var(--line))', background: on ? meta.accent : 'transparent' }}
                    >
                      {on ? <CheckCircle2 className="h-3 w-3 text-white" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium">{account.accountName}</span>
                      <span className="block text-[11px] text-muted">
                        {meta.label} · {account.accountType}
                      </span>
                    </span>
                  </button>
                );
              })}
              {blocked.map((account) => (
                <div key={account.id} className="flex items-center gap-3 rounded-lg border border-line bg-panel2/60 px-3 py-2 opacity-80">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{account.accountName}</span>
                    <span className="block text-[11px] text-danger">token {account.authorizationStatus.toLowerCase()} — reconnect first</span>
                  </span>
                  <Link to="/platforms" className="shrink-0 text-[11px] text-primary">
                    <Link2 className="mr-1 inline h-3 w-3" />
                    Fix
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Publish at">
            <input type="datetime-local" className="input-base text-xs" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </Field>
          <Field label="Approval">
            <label className="flex h-9 items-center gap-2 rounded-lg border border-line bg-panel2 px-3 text-xs">
              <input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} />
              Require approval before upload
            </label>
          </Field>
        </div>

        <Field label="Caption">
          <Textarea rows={3} className="text-xs" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Field>

        <p className="text-[11px] leading-relaxed text-muted">
          Duplicate requests for the same video, account and time are rejected by the idempotency check (FR-AUTO-010). Media reaches the
          platform through the configured media delivery mode.
        </p>
</div>
    </Modal>
  );
}
