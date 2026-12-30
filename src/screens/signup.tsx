import { UserPlus } from 'lucide-react';
import { useRef, useState } from 'react';
import { describeHttpError } from '@/api/http-client';
import { AuthBrandPanel } from '@/components/auth/auth-brand-panel';
import { Badge, Button, Field, Input } from '@/components/ui';
import { useApp } from '@/store/app-context';

/** Backend password policy (`IdentityService.MIN_PASSWORD_LENGTH`), mirrored for inline feedback. */
const MIN_PASSWORD_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldName = 'displayName' | 'email' | 'password' | 'confirmPassword';
type FieldErrors = Partial<Record<FieldName, string>>;

/**
 * Account creation for new users (FR-AUTH-001). Submits `POST /api/v1/auth/register` — controlled
 * registration — and then signs the new account in, because registration returns the created user
 * without a session.
 */
export function SignupScreen({ onSwitchToSignIn }: { onSwitchToSignIn: () => void }) {
  const { register, apiMode } = useApp();
  const isHttp = apiMode === 'http';
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const refs: Record<FieldName, React.RefObject<HTMLInputElement | null>> = {
    displayName: nameRef,
    email: emailRef,
    password: passwordRef,
    confirmPassword: confirmRef,
  };

  /** Mirrors the backend validation so obvious mistakes never leave the browser. */
  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!displayName.trim()) errors.displayName = 'Enter a display name for your account.';
    if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD_LENGTH) {
      errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Both passwords must be the same.';
    }
    return errors;
  }

  /** Duplicate-address failures belong on the email field, everything else on the form. */
  function fieldForServerError(message: string): FieldName | null {
    return /already registered|already exists|EMAIL_|email.*taken/i.test(message) ? 'email' : null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError(null);
      const first = (['displayName', 'email', 'password', 'confirmPassword'] as FieldName[]).find((name) => errors[name]);
      if (first) refs[first].current?.focus();
      return;
    }
    setFieldErrors({});
    setError(null);
    setPending(true);
    try {
      await register({ email: email.trim(), password, displayName: displayName.trim() });
    } catch (err) {
      const message = describeHttpError(err);
      const field = fieldForServerError(message);
      if (field) {
        setFieldErrors({ [field]: message });
        window.requestAnimationFrame(() => refs[field].current?.focus());
      } else {
        setError(message);
        // The submit button is disabled while the request is in flight, so focus is lost; hand it to the alert.
        window.requestAnimationFrame(() => alertRef.current?.focus());
      }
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
            <h1 className="mt-3 text-2xl font-semibold tracking-tight">Create your account</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {isHttp
                ? 'We take you straight into your studio as soon as the account is created. New accounts are off on some studios — if so, ask the person who installed it.'
                : 'Your studio is ready the moment you create the account — we’ll take you straight to it.'}
            </p>
          </div>

          <div className="space-y-3.5">
            <Field label="Display name" error={fieldErrors.displayName}>
              <Input
                ref={nameRef}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="name"
                placeholder="Local Admin"
                maxLength={120}
              />
            </Field>
            <Field label="Email" error={fieldErrors.email}>
              <Input
                ref={emailRef}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@yippilo.local"
                maxLength={320}
              />
            </Field>
            <Field label="Password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`} error={fieldErrors.password}>
              <Input
                ref={passwordRef}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                aria-label="Password"
              />
            </Field>
            <Field label="Confirm password" error={fieldErrors.confirmPassword}>
              <Input
                ref={confirmRef}
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
          </div>

          {error ? (
            <div
              ref={alertRef}
              role="alert"
              tabIndex={-1}
              className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger outline-none"
            >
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
              className="inline-flex min-h-6 items-center font-semibold text-primary underline-offset-2 hover:underline"
            >
              Sign in
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
