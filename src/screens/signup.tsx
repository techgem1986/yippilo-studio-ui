import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { describeHttpError } from '@/api/http-client';
import { AuthBrandPanel } from '@/components/auth/auth-brand-panel';
import { Badge, Button, Field, Input } from '@/components/ui';
import { useApp } from '@/store/app-context';

/** Backend password policy (`IdentityService.MIN_PASSWORD_LENGTH`), mirrored for inline feedback. */
const MIN_PASSWORD_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Account creation for new users (FR-AUTH-001). Submits `POST /api/v1/auth/register` — controlled
 * registration, so the backend answers 403 `REGISTRATION_DISABLED` unless it is enabled with
 * `YIPPILO_ALLOW_REGISTRATION=true` — and then signs the new account in, because registration
 * returns the created user without a session.
 */
export function SignupScreen({ onSwitchToSignIn }: { onSwitchToSignIn: () => void }) {
  const { register, apiMode } = useApp();
  const isHttp = apiMode === 'http';
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  /** Mirrors the backend validation so obvious mistakes never leave the browser. */
  function validationError(): string | null {
    if (!displayName.trim()) return 'Enter a display name for your account.';
    if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD_LENGTH) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (password !== confirmPassword) return 'Both passwords must be the same.';
    return null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validationError();
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(null);
    setPending(true);
    try {
      await register({ email: email.trim(), password, displayName: displayName.trim() });
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-bg text-fg lg:grid-cols-[1.05fr_1fr]">
      <AuthBrandPanel isHttp={isHttp} />

      {/* form panel */}
      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm" noValidate>
          <div className="mb-6">
            <Badge tone="primary">New account</Badge>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">Create your account</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {isHttp
                ? 'Registration is controlled by the backend: POST /api/v1/auth/register answers 403 REGISTRATION_DISABLED until the service runs with YIPPILO_ALLOW_REGISTRATION=true.'
                : 'The mock transport keeps the new account in memory for this browser session; reloading resets it.'}
            </p>
          </div>

          <div className="space-y-3.5">
            <Field label="Display name">
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="name"
                placeholder="Local Admin"
                maxLength={120}
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@yippilo.local"
                maxLength={320}
              />
            </Field>
            <Field label="Password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                aria-label="Password"
              />
            </Field>
            <Field label="Confirm password">
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
          </div>

          {error ? (
            <div role="alert" className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          ) : null}

          <Button type="submit" variant="primary" className="mt-5 w-full justify-center" disabled={pending}>
            {pending ? 'Creating account…' : 'Create account'}
            <UserPlus className="h-4 w-4" />
          </Button>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToSignIn}
              className="font-semibold text-primary underline-offset-2 hover:underline"
            >
              Sign in
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
