import { LogOut, RefreshCw, ServerCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SessionResponse, SystemInfo } from '@/api/contracts';
import { httpClient } from '@/api/transport';
import { Badge, Button } from '@/components/ui';
import { useApp } from '@/store/app-context';

/**
 * HTTP-mode landing surface. Feature screens are moved from the mock transport to HTTP one phase
 * at a time (docs/backend-implementation-plan/plan.md); in HTTP mode this screen deliberately does
 * not render mock data or report mock success.
 */
export function HttpModeScreen() {
  const { logout } = useApp();
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([httpClient.systemInfo(), httpClient.session()])
      .then(([system, current]) => {
        if (!active) return;
        setInfo(system);
        setSession(current);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Backend request failed');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  return (
    <div className="min-h-screen bg-bg px-6 py-10 text-fg">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet text-white">
              <ServerCog className="h-5 w-5" />
            </span>
            <div>
              <div className="text-lg font-semibold leading-none">Yippilo Studio — HTTP mode</div>
              <div className="mt-1 text-xs text-muted">Connected to the local Spring Boot backend (/api/v1)</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setLoading(true);
                setReloadToken((token) => token + 1);
              }}
              disabled={loading}
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button variant="ghost" onClick={logout}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-panel/70 p-4">
            <div className="text-xs uppercase tracking-wide text-muted">Backend</div>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Service</dt>
                <dd className="font-medium">{info?.service ?? '…'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Version</dt>
                <dd className="font-medium">{info?.version ?? '…'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Runtime role</dt>
                <dd className="font-medium">{info?.runtimeRole ?? '…'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Profiles</dt>
                <dd className="font-medium">{info?.activeProfiles.join(', ') || '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-line bg-panel/70 p-4">
            <div className="text-xs uppercase tracking-wide text-muted">Session</div>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Authenticated</dt>
                <dd className="font-medium">{session?.authenticated ? 'Yes' : 'No'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">User</dt>
                <dd className="font-medium">{session?.user ? `${session.user.displayName} (${session.user.email})` : '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Active workspace</dt>
                <dd className="font-medium">{session?.activeWorkspaceId ?? '—'}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-line bg-panel/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            Screen migration status
            <Badge tone="warning">No silent fallback</Badge>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            In HTTP mode the SPA never falls back to mock data. Backend connectivity, sign-in and
            the session flow are live; each feature screen is migrated to the reviewed /api/v1
            contract in its implementation phase. Until a screen is migrated, it is intentionally
            not shown here.
          </p>
        </div>
      </div>
    </div>
  );
}
