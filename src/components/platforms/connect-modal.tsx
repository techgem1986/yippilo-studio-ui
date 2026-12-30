import { CheckCircle2, ChevronRight, Loader2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import api from '@/api/client';
import { Badge, Button, Field, Input, Modal } from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import type { Platform } from '@/data/types';
import { readableMonogram } from '@/lib/color';
import { useApp } from '@/store/app-context';

type Step = 'consent' | 'authorizing' | 'done';

export function ConnectModal({ open, platform, mode, onClose }: { open: boolean; platform: Platform; mode: 'reconnect' | 'new'; onClose: () => void }) {
  const { db, act, toast } = useApp();
  const meta = PLATFORM_META[platform];
  const existing = db.socialAccounts.filter((a) => a.platform === platform);

  const [step, setStep] = useState<Step>('consent');
  const [accountName, setAccountName] = useState('');
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setStep('consent');
    setAccountName('');
    setError(null);
    onClose();
  }

  async function authorize() {
    if (mode === 'new' && accountName.trim().length < 2) {
      setError('Pick a name for the account you are connecting.');
      return;
    }
    setError(null);
    setStep('authorizing');
    const result = await act('social-connect', () => api.social.connect(platform, { mode, accountName: accountName.trim() || undefined }));
    if (!result.ok) {
      setStep('consent');
      return;
    }
    setStep('done');
    toast(mode === 'new' ? `${meta.label} account connected` : `${meta.label} authorization refreshed`, 'SUCCESS');
  }

  const target = existing.find((a) => a.authorizationStatus !== 'CONNECTED') ?? existing[0];

  return (
    <Modal
      open={open}
      onClose={reset}
      width="max-w-xl"
      title={mode === 'new' ? `Connect another ${meta.label} account` : `Connect ${meta.label}`}
      subtitle={`You’ll sign in to ${meta.provider} in a moment — Yippilo never sees your password.`}
      footer={
        step === 'consent' ? (
          <>
            <Button variant="ghost" onClick={reset}>
              Cancel
            </Button>
            <Button variant="primary" onClick={authorize}>
              Authorize with {meta.provider} <ChevronRight className="h-4 w-4" />
            </Button>
          </>
        ) : step === 'authorizing' ? (
          <Button variant="primary" disabled>
            <Loader2 className="h-4 w-4 animate-spin" /> Waiting for consent…
          </Button>
        ) : (
          <Button variant="primary" onClick={reset}>
            Done
          </Button>
        )
      }
    >
      {step === 'consent' ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-line bg-panel2 p-3">
            {(() => {
              const mono = readableMonogram(meta.accent);
              return (
                <span
                  aria-hidden="true"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xs font-bold"
                  style={{ background: mono.background, color: mono.foreground }}
                >
                  {meta.label.slice(0, 2).toUpperCase()}
                </span>
              );
            })()}
            <div className="min-w-0">
              <div className="text-sm font-semibold">
                {mode === 'new' ? `Add a ${meta.accountType}` : target ? `Refresh ${target.accountName}` : `Connect a ${meta.accountType}`}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{meta.requirement}</p>
            </div>
          </div>

          {mode === 'new' ? (
            <Field label={`${meta.accountType} name`} hint="This is the name you’ll see in your list of accounts.">
              <Input
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder={platform === 'INSTAGRAM' ? '@yippilo.studio' : 'Yippilo Studio'}
              />
            </Field>
          ) : null}

          <div>
            <div className="label-caps mb-2">What you’re allowing</div>
            <ul className="space-y-1.5">
              {meta.permissions.map((permission) => (
                <li key={permission} className="flex items-center gap-2 rounded-lg border border-line bg-panel2 px-2.5 py-1.5 text-[11px] text-muted">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
                  {permission}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-[11px] leading-relaxed text-warning">
            <Badge tone="warning">Good to know</Badge>
            <span>
              {meta.capabilities.notes} {meta.docsHint}.
            </span>
          </div>

          {error ? <div role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</div> : null}
        </div>
      ) : null}

      {step === 'authorizing' ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <div className="text-sm font-semibold">Waiting for {meta.provider}…</div>
          <p className="max-w-sm text-[11px] leading-relaxed text-muted">
            You&rsquo;ll come straight back here when you&rsquo;re done.
          </p>
        </div>
      ) : null}

      {step === 'done' ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <CheckCircle2 className="h-7 w-7 text-success" />
          <div className="text-sm font-semibold">{mode === 'new' ? `${meta.label} account connected` : `${meta.label} connection refreshed`}</div>
          <p className="max-w-sm text-[11px] leading-relaxed text-muted">
            Nothing is posted until you schedule a post — this connection is simulated in the demo.
          </p>
        </div>
      ) : null}
    </Modal>
  );
}
