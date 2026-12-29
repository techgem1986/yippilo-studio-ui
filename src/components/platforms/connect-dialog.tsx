import { AlertTriangle, ArrowRight, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { SocialPlatformDto, SocialPlatformReadinessDto } from '@/api/contracts';
import { Button, Field, Input, Modal } from '@/components/ui';
import { PLATFORM_META, PLATFORM_ORDER, isLocalStubEndpoint } from '@/data/platforms';

/** OAuth app credentials the operator pastes into the connect dialog (stored encrypted). */
export interface ConnectCredentials {
  clientId: string;
  clientSecret: string;
}

/**
 * Single connect dialog (FR-SOC-001/004/007): pick the destination, provide the provider OAuth app
 * client ID + secret the first time (stored encrypted, never asked again), then continue to the
 * provider consent screen. The dialog is the gate for the redirect, so nothing here can dead-end in
 * an OAUTH_PROVIDER_NOT_CONFIGURED error.
 */
export function ConnectDialog({
  open,
  platform,
  platforms,
  isAdmin,
  busy,
  error,
  readinessError,
  onSelectPlatform,
  onSubmit,
  onClose,
}: {
  open: boolean;
  platform: SocialPlatformDto;
  platforms: SocialPlatformReadinessDto[];
  isAdmin: boolean;
  busy: boolean;
  error: string | null;
  readinessError: string | null;
  onSelectPlatform: (platform: SocialPlatformDto) => void;
  onSubmit: (credentials: ConnectCredentials | null) => void;
  onClose: () => void;
}) {
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [replace, setReplace] = useState(false);

  const meta = PLATFORM_META[platform];
  const readiness = platforms.find((entry) => entry.platform === platform);
  const configured = readiness?.configured === true;
  const redirectUri = readiness?.redirectUri ?? `/api/v1/social/${platform.toLowerCase()}/callback`;
  const stubEndpoint = isLocalStubEndpoint(readiness?.authorizationEndpoint);
  const endpointHost = (() => {
    try {
      return readiness?.authorizationEndpoint
        ? new URL(readiness.authorizationEndpoint).host
        : '';
    } catch {
      return '';
    }
  })();
  // Admins can always paste new credentials (e.g. after rotating the secret in the provider console).
  const showForm = isAdmin && (!configured || replace);
  const canSubmit =
    (configured && !replace) ||
    (isAdmin && clientId.trim().length > 0 && clientSecret.trim().length > 0);

  function submit() {
    onSubmit(showForm ? { clientId: clientId.trim(), clientSecret: clientSecret.trim() } : null);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Connect ${meta.label}`}
      subtitle={`${meta.provider} · ${meta.accountType}`}
      width="max-w-lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !canSubmit} onClick={submit}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            {busy ? `Waiting for ${meta.provider}…` : `Connect with ${meta.provider}`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {stubEndpoint ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] leading-relaxed text-warning"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            OAuth endpoints are pointed at a local stub ({endpointHost}) — accounts connected here
            are demo data, not a real {meta.provider} account. Run{' '}
            <code>scripts/social-stub.sh stop</code> and restart the API to connect for real.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Destination">
          {PLATFORM_ORDER.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === platform}
              onClick={() => onSelectPlatform(option)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                option === platform
                  ? 'border-primary/60 bg-primary/15 text-primary'
                  : 'border-line bg-panel2 text-muted hover:text-fg'
              }`}
            >
              {PLATFORM_META[option].label}
            </button>
          ))}
        </div>

        {configured && !showForm ? (
          <div className="space-y-2">
            <p className="text-xs leading-relaxed text-muted">
              You will be redirected to {meta.provider} to approve access for this workspace.{' '}
              {readiness?.credentialSource === 'ENVIRONMENT'
                ? `The ${meta.provider} app is configured by this deployment.`
                : `Using the saved ${meta.provider} app.`}
            </p>
            {isAdmin && readiness?.credentialSource !== 'ENVIRONMENT' ? (
              <button
                type="button"
                className="text-[11px] text-primary underline"
                onClick={() => setReplace(true)}
              >
                Replace app credentials
              </button>
            ) : null}
          </div>
        ) : showForm ? (
          <>
            <div className="space-y-2.5">
              <Field label={`${meta.provider} client ID`}>
                <Input
                  placeholder="1234567890-abc.apps.googleusercontent.com"
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                />
              </Field>
              <Field label={`${meta.provider} client secret`}>
                <Input
                  type="password"
                  placeholder="GOCSPX-…"
                  value={clientSecret}
                  onChange={(event) => setClientSecret(event.target.value)}
                />
              </Field>
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              Create an OAuth <strong>Web application</strong> client in the {meta.provider}{' '}
              console and add this authorized redirect URI:
            </p>
            <code className="block overflow-x-auto rounded-lg border border-line bg-panel2 px-2.5 py-2 font-mono text-[11px] text-body">
              {redirectUri}
            </code>
            <p className="text-[11px] leading-relaxed text-muted">
              The secret is stored encrypted on this server and reused for every future connection —
              you will not be asked again.
            </p>
          </>
        ) : (
          <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
            Ask a workspace administrator to add the {meta.provider} app credentials, then try
            again.
          </p>
        )}

        {!readiness && readinessError ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-[11px] leading-relaxed text-warning"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Couldn&rsquo;t check the setup status ({readinessError}).
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs leading-relaxed text-danger"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
