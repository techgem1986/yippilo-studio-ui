import { AlertTriangle, Link2, Unplug } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type {
  AuthorizationStatusDto,
  MediaDeliveryConfigDto,
  MediaDeliveryModeDto,
  SocialAccountDto,
  SocialPlatformDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Field, Input, Panel, PanelHeader, type Tone } from '@/components/ui';
import { PLATFORM_META, PLATFORM_ORDER } from '@/data/platforms';
import { dayShort, relative } from '@/lib/format';

const AUTH_TONE: Record<AuthorizationStatusDto, Tone> = {
  CONNECTED: 'success',
  EXPIRED: 'danger',
  PENDING: 'warning',
  REVOKED: 'neutral',
};

/** SRS §3.2 media-delivery modes with the backend enum values. */
const DELIVERY_MODES: { id: MediaDeliveryModeDto; label: string; body: string }[] = [
  {
    id: 'DIRECT_PUBLIC_HTTPS',
    label: 'Direct public HTTPS storage',
    body: 'Point the workspace at a public bucket/CDN. Simplest, but every render is publicly reachable.',
  },
  {
    id: 'TEMPORARY_SIGNED_HOSTING',
    label: 'Temporary secure media hosting',
    body: 'Recommended: mint an expiring signed URL, validate that the platform can fetch it, then revoke access after publishing.',
  },
  {
    id: 'HOSTED_RELAY',
    label: 'Hosted publishing relay',
    body: 'Optional hosted service that pulls from the local instance and re-serves the file to Meta/Google with your token.',
  },
];

const daysUntil = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);

function defaultNavigate(url: string): void {
  window.location.assign(url);
}

/**
 * HTTP-mode Social accounts screen (T055): platform cards, OAuth connect/reconnect/disconnect and
 * the persisted media-delivery configuration with its reachability readiness (FR-SOC-001/004/007/
 * 010/011, SRS §3.2). Tokens stay server-side: the UI only ever sees account metadata.
 */
export function HttpPlatformsScreen({
  workspaceId,
  isAdmin,
  navigate = defaultNavigate,
}: {
  workspaceId: string | null;
  isAdmin: boolean;
  navigate?: (url: string) => void;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [delivery, setDelivery] = useState<MediaDeliveryConfigDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [disconnectConfirmId, setDisconnectConfirmId] = useState<string | null>(null);
  const [mode, setMode] = useState<MediaDeliveryModeDto>('TEMPORARY_SIGNED_HOSTING');
  const [publicBaseUrl, setPublicBaseUrl] = useState('');
  const [ttl, setTtl] = useState('900');

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [accountList, deliveryConfig] = await Promise.all([
      httpClient.listSocialAccounts(),
      httpClient.getMediaDelivery(),
    ]);
    setAccounts(accountList);
    setDelivery(deliveryConfig);
    setMode(deliveryConfig.mode);
    setPublicBaseUrl(deliveryConfig.publicBaseUrl ?? '');
    setTtl(String(deliveryConfig.signedUrlTtlSeconds));
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([httpClient.listSocialAccounts(), httpClient.getMediaDelivery()])
      .then(([accountList, deliveryConfig]) => {
        if (!active) return;
        setAccounts(accountList);
        setDelivery(deliveryConfig);
        setMode(deliveryConfig.mode);
        setPublicBaseUrl(deliveryConfig.publicBaseUrl ?? '');
        setTtl(String(deliveryConfig.signedUrlTtlSeconds));
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  // The OAuth callback redirects back here with the outcome in the query string; it is derived
  // during render (not stored in state) so no effect-driven re-render is needed.
  const oauthConnected = searchParams.get('connected');
  const oauthError = searchParams.get('error');
  const oauthNotice = oauthConnected
    ? `Account ${oauthConnected} is connected and its tokens are stored encrypted.`
    : oauthError
      ? oauthError === 'access_denied'
        ? 'The provider authorization was denied; no account was connected.'
        : `OAuth failed (${oauthError}); no account was connected.`
      : null;
  const shownError = error ?? (oauthError ? oauthNotice : null);
  const shownMessage = message ?? (!oauthError ? oauthNotice : null);

  async function run(label: string, action: () => Promise<string | void>) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      if (result) {
        await load();
        setMessage(result);
      }
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  async function connect(platform: SocialPlatformDto) {
    setBusy(`connect-${platform}`);
    setError(null);
    setMessage(null);
    try {
      const start = await httpClient.startSocialConnect(platform);
      navigate(start.authorizationUrl);
    } catch (err) {
      setError(describeHttpError(err));
      setBusy(null);
    }
  }

  async function saveDelivery() {
    const parsedTtl = Number(ttl);
    if (!Number.isFinite(parsedTtl) || parsedTtl < 60 || parsedTtl > 86_400) {
      setError('Signed URL lifetime must be between 60 and 86400 seconds.');
      return;
    }
    await run('delivery', async () => {
      const updated = await httpClient.updateMediaDelivery({
        mode,
        publicBaseUrl: publicBaseUrl.trim() ? publicBaseUrl.trim() : null,
        signedUrlTtlSeconds: parsedTtl,
      });
      setDelivery(updated);
      return `Media delivery set to ${updated.mode}.`;
    });
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Social accounts</h1>
        <p className="mt-1 text-xs text-muted">
          {accounts.length} accounts ·{' '}
          {accounts.filter((a) => a.authorizationStatus === 'CONNECTED').length} authorized · OAuth
          tokens are encrypted server-side and never returned to the browser
        </p>
      </div>
      <Button
        variant="primary"
        onClick={() => void connect('YOUTUBE')}
        disabled={busy !== null || !workspaceId}
      >
        <Link2 className="h-4 w-4" /> Connect YouTube
      </Button>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">
          Select a workspace to manage social accounts.
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      {shownError ? (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {shownError}
        </div>
      ) : null}
      {shownMessage ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
        >
          <span>{shownMessage}</span>
          {oauthNotice && !oauthError ? (
            <button
              type="button"
              className="text-[11px] underline"
              onClick={() => setSearchParams({}, { replace: true })}
            >
              Dismiss
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {PLATFORM_ORDER.map((platform) => {
          const meta = PLATFORM_META[platform];
          const list = accounts.filter((account) => account.platform === platform);
          const needsAttention = list.filter(
            (account) => account.authorizationStatus !== 'CONNECTED',
          );
          return (
            <Panel key={platform} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className="grid h-9 w-9 place-items-center rounded-lg text-xs font-bold text-white"
                    style={{ background: meta.accent }}
                  >
                    {meta.label.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="text-sm font-semibold leading-tight">{meta.label}</div>
                    <div className="text-[11px] text-muted">
                      {meta.provider} · {meta.accountType}
                    </div>
                  </div>
                </div>
                {list.length === 0 ? (
                  <Badge tone="neutral">Not connected</Badge>
                ) : needsAttention.length > 0 ? (
                  <Badge tone="danger">{needsAttention.length} need attention</Badge>
                ) : (
                  <Badge tone="success">{list.length} connected</Badge>
                )}
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-muted">{meta.requirement}</p>

              <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-panel2 px-2.5 py-2 text-[10px] leading-relaxed text-muted">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
                {meta.capabilities.notes}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button
                  variant={list.length === 0 ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => void connect(platform)}
                  disabled={busy !== null}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {list.length === 0 ? `Connect with ${meta.provider}` : 'Add another account'}
                </Button>
                {needsAttention.length > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() =>
                      void run('reconnect', async () => {
                        await httpClient.reconnectSocialAccount(needsAttention[0].id);
                        return `${meta.label} authorization refreshed.`;
                      })
                    }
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
          subtitle="Token status is reconciled against the provider; expired accounts pause publishing until reconnected (FR-SOC-010)"
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Platform</th>
                <th>Account</th>
                <th>Type</th>
                <th>External ID</th>
                <th>Authorization</th>
                <th>Token</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const expired = account.authorizationStatus !== 'CONNECTED';
                const days = account.tokenExpiresAt ? daysUntil(account.tokenExpiresAt) : null;
                return (
                  <tr key={account.id} className="hover:bg-panel2/50">
                    <td>
                      <span className="flex items-center gap-2 text-xs font-medium">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: PLATFORM_META[account.platform].accent }}
                        />
                        {PLATFORM_META[account.platform].label}
                      </span>
                    </td>
                    <td className="font-medium">
                      {account.accountName}
                      {account.lastError ? (
                        <span className="block text-[10px] text-danger">{account.lastError}</span>
                      ) : null}
                    </td>
                    <td className="text-[11px] text-muted">{account.accountType}</td>
                    <td className="font-mono text-[11px] text-muted">{account.externalAccountId}</td>
                    <td>
                      <Badge tone={AUTH_TONE[account.authorizationStatus]}>
                        {account.authorizationStatus}
                      </Badge>
                    </td>
                    <td className="text-[11px]">
                      {!account.tokenExpiresAt ? (
                        <span className="text-muted">no expiry reported</span>
                      ) : expired ? (
                        <span className="text-danger">expired {relative(account.tokenExpiresAt)}</span>
                      ) : days !== null && days <= 7 ? (
                        <span className="text-warning">
                          expires in {days}d · {dayShort(account.tokenExpiresAt)}
                        </span>
                      ) : (
                        <span className="text-muted">expires {dayShort(account.tokenExpiresAt)}</span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        {disconnectConfirmId === account.id ? (
                          <>
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={busy !== null}
                              onClick={() =>
                                void run('disconnect', async () => {
                                  await httpClient.disconnectSocialAccount(account.id);
                                  setDisconnectConfirmId(null);
                                  return `${account.accountName} disconnected and tokens revoked.`;
                                })
                              }
                            >
                              Confirm disconnect
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDisconnectConfirmId(null)}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            {expired ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={busy !== null}
                                onClick={() =>
                                  void run('reconnect', async () => {
                                    await httpClient.reconnectSocialAccount(account.id);
                                    return `${account.accountName} reconnected.`;
                                  })
                                }
                              >
                                Reconnect
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="icon"
                              title={`Disconnect ${account.accountName}`}
                              disabled={busy !== null}
                              onClick={() => setDisconnectConfirmId(account.id)}
                            >
                              <Unplug className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {accounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-muted">
                    {loading
                      ? 'Loading accounts…'
                      : 'No accounts connected yet — connect YouTube, Facebook or Instagram to start publishing.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Media delivery"
            subtitle="A locally stored file cannot be fetched by Meta or YouTube, so every publish uses an expiring validated URL (SRS §3.2)"
          />
          <div className="space-y-3 px-4 py-4">
            {delivery ? (
              <div className="text-[11px] text-muted">
                Current mode: <span className="font-medium text-body">{delivery.mode}</span> ·{' '}
                {delivery.ready ? (
                  <span className="text-success">ready</span>
                ) : (
                  <span className="text-warning">not ready</span>
                )}
                {delivery.reachabilityVerifiedAt ? (
                  <> · reachability verified {relative(delivery.reachabilityVerifiedAt)}</>
                ) : null}
                <span className="block pt-1">{delivery.detail}</span>
              </div>
            ) : (
              <p className="text-[11px] text-muted">Loading media-delivery configuration…</p>
            )}

            {isAdmin ? (
              <>
                <div className="space-y-2">
                  {DELIVERY_MODES.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setMode(option.id)}
                      className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition ${
                        mode === option.id
                          ? 'border-primary/60 bg-primary/10'
                          : 'border-line bg-panel2 hover:border-primary/40'
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                          mode === option.id ? 'border-primary' : 'border-line'
                        }`}
                      >
                        {mode === option.id ? (
                          <span className="h-2 w-2 rounded-full bg-primary" />
                        ) : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold">{option.label}</span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                          {option.body}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Public base URL" hint="Required for direct public HTTPS delivery">
                    <Input
                      value={publicBaseUrl}
                      placeholder="https://media.example.com"
                      onChange={(event) => setPublicBaseUrl(event.target.value)}
                    />
                  </Field>
                  <Field label="Signed URL lifetime (seconds)" hint="60 – 86400">
                    <Input
                      value={ttl}
                      inputMode="numeric"
                      onChange={(event) => setTtl(event.target.value)}
                    />
                  </Field>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => void saveDelivery()}
                >
                  Save media delivery
                </Button>
              </>
            ) : (
              <p className="text-[11px] text-muted">
                Only workspace administrators can change the media-delivery mode.
              </p>
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Publishing readiness"
            subtitle="A destination is ready when at least one account is authorized; publishing also respects approval and budget gates"
          />
          <div className="divide-y divide-line/70">
            {PLATFORM_ORDER.map((platform) => {
              const meta = PLATFORM_META[platform];
              const list = accounts.filter((account) => account.platform === platform);
              const live = list.filter((account) => account.authorizationStatus === 'CONNECTED');
              const state =
                live.length > 0 ? 'READY' : list.length > 0 ? 'ACTION_NEEDED' : 'NOT_CONNECTED';
              return (
                <div key={platform} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: meta.accent }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium">{meta.label}</div>
                    <div className="text-[11px] text-muted">
                      {state === 'READY'
                        ? `${live.length} authorized account${live.length > 1 ? 's' : ''} · ${meta.capabilities.reels}`
                        : state === 'ACTION_NEEDED'
                          ? 'reconnect the account to resume publishing'
                          : 'no account connected yet'}
                    </div>
                  </div>
                  <Badge
                    tone={state === 'READY' ? 'success' : state === 'ACTION_NEEDED' ? 'danger' : 'neutral'}
                  >
                    {state === 'READY'
                      ? 'Ready'
                      : state === 'ACTION_NEEDED'
                        ? 'Action needed'
                        : 'Not connected'}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}


