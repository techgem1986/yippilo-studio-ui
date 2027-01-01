import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { SocialAccountDto, SocialPlatformDto, SocialPlatformReadinessDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Field, Input, Panel, PanelHeader, Tabs, type Tone } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { PLATFORM_META, PLATFORM_ORDER } from '@/data/platforms';
import { useSession } from '@/screens/session-context';
import { useApp } from '@/store/app-context';
import { getFirebaseAuth } from '@/lib/firebase';
import { ChargeReview } from '@/components/charge-review';

type TabId = 'profile' | 'social' | 'account' | 'charges';
const STATUS_TONE: Record<string, Tone> = { CONNECTED: 'success', EXPIRED: 'warning', PENDING: 'neutral', REVOKED: 'danger' };

/** Settings (persona 1): profile, social accounts and permanent account deletion. */
export function SettingsScreen() {
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab');
  const tab: TabId = tabParam === 'social' || tabParam === 'account' || tabParam === 'charges' ? tabParam : 'profile';
  const { user, applyUser } = useSession();
  const { logout } = useApp();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [readiness, setReadiness] = useState<SocialPlatformReadinessDto[]>([]);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadSocial() {
    const [list, platforms] = await Promise.all([httpClient.listSocialAccounts(), httpClient.listSocialPlatforms()]);
    setAccounts(list);
    setReadiness(platforms);
  }

  useEffect(() => {
    if (tab !== 'social') return;
    // Deferred so the effect body itself never calls setState synchronously.
    void Promise.resolve()
      .then(() => loadSocial())
      .catch((err: unknown) => setError(toErrorBanner(err)));
  }, [tab]);

  async function run(key: string, action: () => Promise<string | null>) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      const message = await action();
      if (message) setNotice(message);
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(null);
    }
  }

  function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    void run('profile', async () => {
      const updated = await httpClient.updateProfile({ displayName: displayName.trim(), email: email.trim() });
      applyUser(updated);
      return 'Profile saved.';
    });
  }

  function connect(platform: SocialPlatformDto) {
    void run(`connect-${platform}`, async () => {
      const start = await httpClient.startSocialConnect(platform);
      window.location.assign(start.authorizationUrl);
      return null;
    });
  }

  function disconnect(account: SocialAccountDto) {
    void run(`disconnect-${account.id}`, async () => {
      await httpClient.disconnectSocialAccount(account.id);
      await loadSocial();
      return `${account.accountName} disconnected.`;
    });
  }

  function reconnect(account: SocialAccountDto) {
    void run(`reconnect-${account.id}`, async () => {
      const result = await httpClient.reconnectSocialAccount(account.id);
      await loadSocial();
      return result.authorizationStatus === 'CONNECTED' ? `${account.accountName} reconnected.` : `Reconnect status: ${result.authorizationStatus}.`;
    });
  }

  function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    void run('delete', async () => {
      await httpClient.deleteAccount({ password, confirm });
      logout();
      return null;
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-xs text-muted">Your profile, connected social accounts and account controls.</p>
      </div>

      <Tabs<TabId>
        value={tab}
        onChange={(next) => setParams(next === 'profile' ? {} : { tab: next }, { replace: true })}
        items={[
          { value: 'profile', label: 'Profile' },
          { value: 'social', label: 'Social accounts', count: accounts.length || undefined },
          { value: 'charges', label: 'AI charges' },
          { value: 'account', label: 'Delete account' },
        ]}
      />

      {error ? <ErrorBanner error={error} /> : null}
      {notice ? <div role="status" className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-xs text-success">{notice}</div> : null}

      {tab === 'charges' ? <ChargeReview /> : null}

      {tab === 'profile' ? (
        <Panel>
          <PanelHeader title="Profile" subtitle="How your account is shown in the studio" />
          <form onSubmit={saveProfile} className="grid gap-3 px-4 py-4 sm:grid-cols-2">
            <Field label="Display name">
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" />
            </Field>
            <Field label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" disabled={getFirebaseAuth() !== null} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" size="sm" disabled={busy === 'profile'}>
                {busy === 'profile' ? 'Saving…' : 'Save profile'}
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      {tab === 'social' ? (
        <div className="space-y-4">
          <Link
            to="/journey"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary underline-offset-2 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to Create Video
          </Link>
          <Panel>
            <PanelHeader title="Connected accounts" subtitle="Where your videos are published" />
            <div className="px-4 py-3">
              {accounts.length === 0 ? (
                <p className="text-xs text-muted">No social accounts connected yet. Connect one below to publish videos.</p>
              ) : (
                <ul className="space-y-2">
                  {accounts.map((account) => (
                    <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-panel2 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{PLATFORM_META[account.platform]?.label ?? account.platform}</span>
                          <span className="text-muted">{account.accountName}</span>
                          <Badge tone={STATUS_TONE[account.authorizationStatus] ?? 'neutral'}>{account.authorizationStatus.toLowerCase()}</Badge>
                        </div>
                        {account.lastError ? <div className="mt-0.5 text-danger">{account.lastError}</div> : null}
                      </div>
                      <div className="flex gap-1.5">
                        {account.authorizationStatus === 'EXPIRED' ? (
                          <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => reconnect(account)}>Reconnect</Button>
                        ) : null}
                        <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => disconnect(account)}>Disconnect</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Connect a social account" subtitle="Connect YouTube, Facebook or Instagram" />
            <div className="space-y-2 px-4 py-3">
              <div className="flex flex-wrap gap-2">
                {PLATFORM_ORDER.map((platform) => {
                  const ready = readiness.find((item) => item.platform === platform);
                  return (
                    <Button key={platform} size="sm" variant="secondary" disabled={busy !== null} onClick={() => connect(platform as SocialPlatformDto)}>
                      Connect {PLATFORM_META[platform].label}
                      {ready && !ready.configured ? ' (admin setup needed)' : ''}
                    </Button>
                  );
                })}
              </div>
              {readiness.some((item) => !item.configured) ? (
                <p className="text-[11px] text-muted">
                  Platforms marked “admin setup needed” require the platform administrator to configure the OAuth app in Admin Settings.
                </p>
              ) : null}
            </div>
          </Panel>
        </div>
      ) : null}

      {tab === 'account' ? (
        <Panel>
          <PanelHeader title="Delete account" subtitle="Permanently remove your account and all of its content" />
          <div className="px-4 py-4">
            {getFirebaseAuth() ? <p className="text-xs leading-relaxed text-muted">
              Account deletion is not yet available for Firebase accounts. Contact your studio administrator.
            </p> : <>
            <p className="text-xs leading-relaxed text-muted">
              Deleting your account removes your series, videos, media, connected social accounts, usage history and
              stored files. This cannot be undone. Enter your password and type <strong>DELETE</strong> to confirm.
            </p>
            <form onSubmit={deleteAccount} className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Password">
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              </Field>
              <Field label="Type DELETE to confirm">
                <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DELETE" />
              </Field>
              <div className="sm:col-span-2">
                <Button type="submit" variant="danger" size="sm" disabled={busy === 'delete' || !password || !confirm}>
                  {busy === 'delete' ? 'Deleting…' : 'Delete my account'}
                </Button>
              </div>
            </form>
            </>}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

