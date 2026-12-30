import { Link2, Unplug } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type {
  AuthorizationStatusDto,
  MediaDeliveryConfigDto,
  MediaDeliveryModeDto,
  SocialAccountDto,
  SocialPlatformDto,
  SocialPlatformReadinessDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { ConnectDialog, type ConnectCredentials } from '@/components/platforms/connect-dialog';
import { Badge, Button, Field, Input, Panel, PanelHeader, type Tone } from '@/components/ui';
import { PLATFORM_META, PLATFORM_ORDER, PLATFORM_PROVIDER_KEY, isLocalStubEndpoint } from '@/data/platforms';
import { dayShort, relative } from '@/lib/format';

const AUTH_TONE: Record<AuthorizationStatusDto, Tone> = {
  CONNECTED: 'success',
  EXPIRED: 'danger',
  PENDING: 'warning',
  REVOKED: 'neutral',
};

/** How a locally stored video reaches the platform, in creator words. */
const DELIVERY_MODES: { id: MediaDeliveryModeDto; label: string; body: string }[] = [
  {
    id: 'DIRECT_PUBLIC_HTTPS',
    label: 'Public link to your storage',
    body: 'Point your studio at a public bucket or CDN. Simplest to set up, but every finished video is publicly reachable.',
  },
  {
    id: 'TEMPORARY_SIGNED_HOSTING',
    label: 'Temporary secure link',
    body: 'Recommended: we create a private link that expires, check the platform can fetch it, then revoke it once the post is live.',
  },
  {
    id: 'HOSTED_RELAY',
    label: 'Hosted publishing relay',
    body: 'An optional hosted service that fetches the video from your computer and passes it to YouTube or Instagram.',
  },
];

const deliveryLabel = (mode: string) => DELIVERY_MODES.find((option) => option.id === mode)?.label ?? 'Temporary secure link';

/** OAuth callback failures (`/platforms?error=`) mapped to plain-language copy. */
const OUTCOME_ERRORS: Record<string, string> = {
  access_denied: 'The authorization was cancelled on the provider screen; no account was connected.',
  oauth_failed: 'The provider did not complete the authorization. Try again.',
  oauth_state_invalid: 'The authorization attempt expired or was already used. Try again.',
  oauth_state_expired: 'The authorization took longer than 10 minutes. Try again.',
  oauth_platform_mismatch: 'The authorization belonged to a different platform. Try again.',
  oauth_code_missing: 'The provider did not return an authorization code. Try again.',
  oauth_account_unresolved:
    'The signed-in account has no eligible channel, Page or Instagram professional account.',
  oauth_permission_denied:
    'Meta denied the Page permissions (pages_show_list). Add them to your Meta app, approve the Page access on the consent screen and reconnect.',
  oauth_token_rejected: 'The provider rejected the access token. Reconnect the account.',
  oauth_token_exchange_failed: 'The provider rejected the token exchange. Try again.',
  oauth_account_fetch_failed:
    'The account details could not be read from the provider. Reconnect — if this is Meta, check that pages_show_list / pages_read_engagement are added to the app and approved.',
};

const daysUntil = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);

function defaultNavigate(url: string): void {
  window.location.assign(url);
}

/**
 * HTTP-mode Social accounts screen (T055): a compact destination list (YouTube / Facebook /
 * Instagram) with the connected accounts, a single connect dialog that asks for the provider OAuth
 * app credentials the first time and stores them encrypted, plus the media-delivery configuration
 * (FR-SOC-001/004/007/010/011, SRS §3.2). Tokens never leave the server.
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
  const [platforms, setPlatforms] = useState<SocialPlatformReadinessDto[]>([]);
  const [delivery, setDelivery] = useState<MediaDeliveryConfigDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [readinessError, setReadinessError] = useState<string | null>(null);
  const [disconnectConfirmId, setDisconnectConfirmId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogPlatform, setDialogPlatform] = useState<SocialPlatformDto>('YOUTUBE');
  const [dialogBusy, setDialogBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [mode, setMode] = useState<MediaDeliveryModeDto>('TEMPORARY_SIGNED_HOSTING');
  const [publicBaseUrl, setPublicBaseUrl] = useState('');
  const [ttl, setTtl] = useState('900');

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [accountList, deliveryConfig, platformList] = await Promise.all([
      httpClient.listSocialAccounts(),
      httpClient.getMediaDelivery(),
      // Readiness decides what the connect dialog can do; on failure it stays unknown (never ready).
      httpClient.listSocialPlatforms().catch((err: unknown) => {
        setReadinessError(describeHttpError(err));
        return [] as SocialPlatformReadinessDto[];
      }),
    ]);
    setAccounts(accountList);
    setDelivery(deliveryConfig);
    setMode(deliveryConfig.mode);
    setPublicBaseUrl(deliveryConfig.publicBaseUrl ?? '');
    setTtl(String(deliveryConfig.signedUrlTtlSeconds));
    setPlatforms(platformList);
    if (platformList.length > 0) setReadinessError(null);
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([
      httpClient.listSocialAccounts(),
      httpClient.getMediaDelivery(),
      httpClient.listSocialPlatforms().catch((err: unknown) => {
        setReadinessError(describeHttpError(err));
        return [] as SocialPlatformReadinessDto[];
      }),
    ])
      .then(([accountList, deliveryConfig, platformList]) => {
        if (!active) return;
        setAccounts(accountList);
        setDelivery(deliveryConfig);
        setMode(deliveryConfig.mode);
        setPublicBaseUrl(deliveryConfig.publicBaseUrl ?? '');
        setTtl(String(deliveryConfig.signedUrlTtlSeconds));
        setPlatforms(platformList);
        if (platformList.length > 0) setReadinessError(null);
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

  // The OAuth callback redirects back here with the outcome in the query string.
  const oauthConnected = searchParams.get('connected');
  const oauthError = searchParams.get('error');
  const connectedAccount = oauthConnected
    ? accounts.find((account) => account.id === oauthConnected)
    : undefined;
  const connectedCount = accounts.filter(
    (account) => account.authorizationStatus === 'CONNECTED',
  ).length;

  function clearOutcome() {
    if (oauthConnected || oauthError) setSearchParams({}, { replace: true });
  }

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

  function openDialog(platform?: SocialPlatformDto) {
    const target =
      platform ??
      PLATFORM_ORDER.find(
        (option) =>
          !accounts.some(
            (account) => account.platform === option && account.authorizationStatus === 'CONNECTED',
          ),
      ) ??
      'YOUTUBE';
    setDialogPlatform(target);
    setDialogError(null);
    setDialogOpen(true);
  }

  /** Saves the pasted OAuth app (encrypted) when needed, then starts the provider redirect. */
  async function startConnect(credentials: ConnectCredentials | null) {
    setDialogBusy(true);
    setDialogError(null);
    try {
      if (credentials) {
        await httpClient.saveSocialOAuthApp(PLATFORM_PROVIDER_KEY[dialogPlatform], credentials);
        const refreshed = await httpClient
          .listSocialPlatforms()
          .catch(() => [] as SocialPlatformReadinessDto[]);
        if (refreshed.length > 0) setPlatforms(refreshed);
      }
      const start = await httpClient.startSocialConnect(dialogPlatform);
      navigate(start.authorizationUrl);
    } catch (err) {
      setDialogError(describeHttpError(err));
      setDialogBusy(false);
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
      setMode(updated.mode);
      setPublicBaseUrl(updated.publicBaseUrl ?? '');
      setTtl(String(updated.signedUrlTtlSeconds));
      setDeliveryOpen(false);
      return `How your video reaches the platform set to “${deliveryLabel(updated.mode)}”.`;
    });
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Social accounts</h1>
        <p className="mt-1 text-xs text-muted">
          {loading
            ? 'Loading accounts…'
            : `${accounts.length} accounts · ${connectedCount} authorized · tokens are encrypted server-side and never returned to the browser`}
        </p>
      </div>
      <Button variant="primary" onClick={() => openDialog()} disabled={!workspaceId}>
        <Link2 className="h-4 w-4" /> Connect account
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

      {oauthConnected ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
        >
          <span>
            Account {connectedAccount ? connectedAccount.accountName : oauthConnected} is connected
            and its tokens are stored encrypted.
          </span>
          <button type="button" className="text-[11px] underline" onClick={clearOutcome}>
            Dismiss
          </button>
        </div>
      ) : null}
      {oauthError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          <span>
            {OUTCOME_ERRORS[oauthError] ??
              `OAuth failed (${oauthError}); no account was connected.`}
          </span>
          <button type="button" className="text-[11px] underline" onClick={clearOutcome}>
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {PLATFORM_ORDER.map((platform) => {
          const meta = PLATFORM_META[platform];
          const readiness = platforms.find((entry) => entry.platform === platform);
          const list = accounts.filter((account) => account.platform === platform);
          const attention = list.filter((account) => account.authorizationStatus !== 'CONNECTED');
          const configured = readiness?.configured === true;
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
                ) : attention.length > 0 ? (
                  <Badge tone="danger">{attention.length} need attention</Badge>
                ) : (
                  <Badge tone="success">{list.length} connected</Badge>
                )}
              </div>

              {!configured ? (
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  {isAdmin
                    ? `You will be asked for the ${meta.provider} client ID and secret when you connect — stored encrypted on this server.`
                    : `Ask a workspace administrator to set up the ${meta.provider} app before connecting.`}
                </p>
              ) : null}

              {isLocalStubEndpoint(readiness?.authorizationEndpoint) ? (
                <p className="mt-2 rounded-lg border border-warning/30 bg-warning/10 px-2.5 py-2 text-[10px] leading-relaxed text-warning">
                  Local OAuth stub in use — accounts connected here are demo data, not a real{' '}
                  {meta.provider} account.
                </p>
              ) : null}

              <div className="mt-3 space-y-2">
                {list.map((account) => {
                  const expired = account.authorizationStatus !== 'CONNECTED';
                  const days = account.tokenExpiresAt ? daysUntil(account.tokenExpiresAt) : null;
                  return (
                    <div
                      key={account.id}
                      className="rounded-lg border border-line bg-panel2/60 px-3 py-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium">{account.accountName}</div>
                          <div className="truncate text-[11px] text-muted">
                            {account.accountType} ·{' '}
                            <span className="font-mono">{account.externalAccountId}</span>
                          </div>
                        </div>
                        <Badge tone={AUTH_TONE[account.authorizationStatus]}>
                          {account.authorizationStatus}
                        </Badge>
                      </div>
                      <div className="mt-1 text-[11px]">
                        {!account.tokenExpiresAt ? (
                          <span className="text-muted">no expiry reported</span>
                        ) : expired ? (
                          <span className="text-danger">
                            expired {relative(account.tokenExpiresAt)}
                          </span>
                        ) : days !== null && days <= 7 ? (
                          <span className="text-warning">
                            expires in {days}d · {dayShort(account.tokenExpiresAt)}
                          </span>
                        ) : (
                          <span className="text-muted">
                            expires {dayShort(account.tokenExpiresAt)}
                          </span>
                        )}
                      </div>
                      {account.lastError ? (
                        <div className="mt-1 text-[10px] text-danger">{account.lastError}</div>
                      ) : null}
                      <div className="mt-2 flex items-center justify-end gap-1.5">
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
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button
                  variant={list.length === 0 ? 'primary' : 'secondary'}
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => openDialog(platform)}
                >
                  <Link2 className="h-3.5 w-3.5" /> Connect {meta.label}
                </Button>
              </div>
            </Panel>
          );
        })}
      </div>

      <Panel>
        <PanelHeader
          title="How your video reaches YouTube"
          subtitle="Publishing uses a link that expires and is checked first."
          action={
            isAdmin ? (
              <Button variant="ghost" size="sm" onClick={() => setDeliveryOpen((open) => !open)}>
                {deliveryOpen ? 'Close' : 'Change'}
              </Button>
            ) : undefined
          }
        />
        <div className="space-y-3 px-4 py-3">
          {delivery ? (
            <div className="text-[11px] text-muted">
              Current choice: <span className="font-medium text-body">{deliveryLabel(delivery.mode)}</span> ·{' '}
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

          {!isAdmin ? (
            <p className="text-[11px] text-muted">
              Only workspace administrators can change the media-delivery mode.
            </p>
          ) : deliveryOpen ? (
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
          ) : null}
        </div>
      </Panel>

      <ConnectDialog
        key={dialogPlatform}
        open={dialogOpen}
        platform={dialogPlatform}
        platforms={platforms}
        isAdmin={isAdmin}
        busy={dialogBusy}
        error={dialogError}
        readinessError={readinessError}
        onSelectPlatform={(next) => {
          setDialogPlatform(next);
          setDialogError(null);
        }}
        onSubmit={(credentials) => void startConnect(credentials)}
        onClose={() => {
          setDialogOpen(false);
          setDialogError(null);
        }}
      />
    </div>
  );
}
