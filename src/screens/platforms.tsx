import { AlertTriangle, Link2, Unplug } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/api/client';
import { ConnectModal } from '@/components/platforms/connect-modal';
import { Badge, Button, Panel, PanelHeader, type Tone } from '@/components/ui';
import { AUTHORIZATION_STATUS_LABELS } from '@/data/labels';
import { MEDIA_DELIVERY_MODES, PLATFORM_META, PLATFORM_ORDER, type MediaDeliveryMode } from '@/data/platforms';
import type { Platform } from '@/data/types';
import { readableMonogram } from '@/lib/color';
import { dayShort, num, relative } from '@/lib/format';
import { useApp } from '@/store/app-context';

const AUTH_TONE: Record<string, Tone> = { CONNECTED: 'success', EXPIRED: 'danger', PENDING: 'warning' };
const DELIVERY_KEY = 'yippilo-studio-ui.media-delivery';
const daysUntil = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);

export function PlatformsScreen() {
  const { db, act, toast } = useApp();
  const [modal, setModal] = useState<{ platform: Platform; mode: 'reconnect' | 'new' } | null>(null);
  const [delivery, setDelivery] = useState<MediaDeliveryMode>(() => (localStorage.getItem(DELIVERY_KEY) as MediaDeliveryMode) ?? 'TEMP_HOSTING');

  function chooseDelivery(mode: MediaDeliveryMode) {
    setDelivery(mode);
    localStorage.setItem(DELIVERY_KEY, mode);
    toast(`Media delivery set to “${MEDIA_DELIVERY_MODES.find((m) => m.id === mode)?.label}”`, 'INFO');
  }

  const accounts = db.socialAccounts;
  const connected = accounts.filter((a) => a.authorizationStatus === 'CONNECTED');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Social accounts</h1>
          <p className="mt-1 text-xs text-muted">
            Connect the accounts you post to — each one takes about a minute. {accounts.length} accounts · {connected.length} connected
          </p>
        </div>
        <Button variant="primary" onClick={() => setModal({ platform: 'YOUTUBE', mode: 'new' })}>
          <Link2 className="h-4 w-4" /> Connect an account
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {PLATFORM_ORDER.map((platform) => {
          const meta = PLATFORM_META[platform];
          const list = accounts.filter((a) => a.platform === platform);
          const expired = list.filter((a) => a.authorizationStatus !== 'CONNECTED');
          return (
            <Panel key={platform} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  {(() => {
                    const mono = readableMonogram(meta.accent);
                    return (
                      <span
                        aria-hidden="true"
                        className="grid h-9 w-9 place-items-center rounded-lg text-xs font-bold"
                        style={{ background: mono.background, color: mono.foreground }}
                      >
                        {meta.label.slice(0, 2).toUpperCase()}
                      </span>
                    );
                  })()}
                  <div>
                    <div className="text-sm font-semibold leading-tight">{meta.label}</div>
                    <div className="text-[11px] text-muted">
                      {meta.provider} · {meta.accountType}
                    </div>
                  </div>
                </div>
                {list.length === 0 ? (
                  <Badge tone="neutral">Not connected</Badge>
                ) : expired.length > 0 ? (
                  <Badge tone="danger">{expired.length} expired</Badge>
                ) : (
                  <Badge tone="success">{list.length} connected</Badge>
                )}
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-muted">{meta.requirement}</p>

              <div className="mt-3 space-y-1 text-[11px]">
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Publishing</span>
                  <span className="text-right">{meta.capabilities.publishing}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Short-form</span>
                  <span className="text-right">{meta.capabilities.reels}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Metadata</span>
                  <span className="text-right">{meta.capabilities.metadata}</span>
                </div>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-panel2 px-2.5 py-2 text-[10px] leading-relaxed text-muted">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
                {meta.capabilities.notes}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button variant={list.length === 0 ? 'primary' : 'secondary'} size="sm" onClick={() => setModal({ platform, mode: list.length === 0 ? 'reconnect' : 'new' })}>
                  <Link2 className="h-3.5 w-3.5" />
                  {list.length === 0 ? `Connect with ${meta.provider}` : 'Add another account'}
                </Button>
                {expired.length > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      const result = await act('social-reconnect', () => api.social.reconnect(expired[0].id));
                      if (result.ok) toast(`${meta.label} authorization refreshed`, 'SUCCESS');
                    }}
                  >
                    Reconnect
                  </Button>
                ) : null}
              </div>
            </Panel>
          );
        })}
      </div>

      <Panel className="overflow-hidden">
        <PanelHeader
          title="Connected accounts"
          subtitle="A connection that has expired is paused until you reconnect it."
          action={
            <Link to="/calendar" className="inline-flex min-h-6 items-center text-[11px] text-primary">
              Publishing calendar
            </Link>
          }
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Platform</th>
                <th>Account</th>
                <th>Type</th>
                <th>Account ID</th>
                <th className="text-right">Followers</th>
                <th>Connection</th>
                <th>Access</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const days = daysUntil(account.tokenExpiresAt);
                const expired = account.authorizationStatus !== 'CONNECTED';
                return (
                  <tr key={account.id} className="hover:bg-panel2/50">
                    <td>
                      <span className="flex items-center gap-2 text-xs font-medium">
                        <span className="h-2 w-2 rounded-full" style={{ background: PLATFORM_META[account.platform].accent }} />
                        {PLATFORM_META[account.platform].label}
                      </span>
                    </td>
                    <td className="font-medium">{account.accountName}</td>
                    <td className="text-[11px] text-muted">{account.accountType}</td>
                    <td className="font-mono text-[11px] text-muted">{account.externalAccountId}</td>
                    <td className="text-right">{num(account.followers)}</td>
                    <td>
                      <Badge tone={AUTH_TONE[account.authorizationStatus]}>{AUTHORIZATION_STATUS_LABELS[account.authorizationStatus]}</Badge>
                    </td>
                    <td className="text-[11px]">
                      {expired ? (
                        <span className="text-danger">expired {relative(account.tokenExpiresAt)}</span>
                      ) : days <= 7 ? (
                        <span className="text-warning">expires in {days}d · {dayShort(account.tokenExpiresAt)}</span>
                      ) : (
                        <span className="text-muted">expires {dayShort(account.tokenExpiresAt)}</span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        {expired ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={async () => {
                              const result = await act('social-reconnect', () => api.social.reconnect(account.id));
                              if (result.ok) toast(`${account.accountName} reconnected`, 'SUCCESS');
                            }}
                          >
                            Reconnect
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="icon"
                          title={`Disconnect ${account.accountName}`}
                          onClick={async () => {
                            const result = await act('social-disconnect', () => api.social.disconnect(account.id));
                            if (result.ok) toast(`${account.accountName} disconnected`, 'INFO');
                          }}
                        >
                          <Unplug className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {accounts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-muted">
                    No accounts connected yet — connect YouTube, Facebook or Instagram to start publishing.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="How your video reaches YouTube" subtitle="YouTube, Facebook and Instagram fetch the finished video from a link they can reach." />
          <div className="space-y-2 px-4 py-4">
            {MEDIA_DELIVERY_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => chooseDelivery(mode.id)}
                className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition ${
                  delivery === mode.id ? 'border-primary/60 bg-primary/10' : 'border-line bg-panel2 hover:border-primary/40'
                }`}
              >
                <span
                  className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                    delivery === mode.id ? 'border-primary' : 'border-line'
                  }`}
                >
                  {delivery === mode.id ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold">{mode.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{mode.body}</span>
                </span>
              </button>
            ))}
            <p className="pt-1 text-[11px] leading-relaxed text-muted">
              Whichever option you choose, we create a link that expires, check the platform can fetch it, and revoke access once the post is
              live.
            </p>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Publishing readiness" subtitle="A destination is ready when at least one account is connected." />
          <div className="divide-y divide-line/70">
            {PLATFORM_ORDER.map((platform) => {
              const meta = PLATFORM_META[platform];
              const list = accounts.filter((a) => a.platform === platform);
              const live = list.filter((a) => a.authorizationStatus === 'CONNECTED');
              const state = live.length > 0 ? 'READY' : list.length > 0 ? 'TOKEN_EXPIRED' : 'NOT_CONNECTED';
              return (
                <div key={platform} className="flex items-center gap-3 px-4 py-3">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: meta.accent }} />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium">{meta.label}</div>
                    <div className="text-[11px] text-muted">
                      {state === 'READY'
                        ? `${live.length} connected ${live.length === 1 ? 'account' : 'accounts'} · ${meta.capabilities.reels}`
                        : state === 'TOKEN_EXPIRED'
                          ? 'reconnect the account to resume posting'
                          : 'no account connected yet'}
                    </div>
                  </div>
                  <Badge tone={state === 'READY' ? 'success' : state === 'TOKEN_EXPIRED' ? 'danger' : 'neutral'}>
                    {state === 'READY' ? 'Ready' : state === 'TOKEN_EXPIRED' ? 'Action needed' : 'Not connected'}
                  </Badge>
                </div>
              );
            })}
            <div className="px-4 py-3 text-[11px] leading-relaxed text-muted">
              Even when a destination is ready, your series approval mode and daily budget still apply. When a post fails we check the
              platform before trying again, so nothing is posted twice.
            </div>
          </div>
        </Panel>
      </div>


      {modal ? <ConnectModal open platform={modal.platform} mode={modal.mode} onClose={() => setModal(null)} /> : null}
    </div>
  );
}
