import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HttpApiError, toErrorBanner } from '@/api/http-client';
import { AuthBrandPanel } from '@/components/auth/auth-brand-panel';
import { Badge, Button, ErrorBanner, Field, Input } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { useDocumentTitle } from '@/lib/document-title';
import { useApp } from '@/store/app-context';
import { firebaseRegister, getFirebaseAuth } from '@/lib/firebase';

/** Backend password policy (`IdentityService.MIN_PASSWORD_LENGTH`), mirrored for inline feedback. */
const MIN_PASSWORD_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldName = 'displayName' | 'email' | 'password' | 'confirmPassword';
type FieldErrors = Partial<Record<FieldName, string>>;

/**
 * Account creation (persona 1): submits POST /api/v1/auth/register and signs the new account in
 * (registration returns the created user without a session).
 */
export function SignupScreen() {
  const { register } = useApp();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | BannerError | null>(null);
  const [pending, setPending] = useState(false);
  const [registered, setRegistered] = useState(false);
  useDocumentTitle('Create your account');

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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError(null);
      return;
    }
    setFieldErrors({});
    setError(null);
    setPending(true);
    try {
      if (getFirebaseAuth()) {
        await firebaseRegister(email.trim(), password, displayName.trim());
        setRegistered(true);
      } else {
        await register({ email: email.trim(), password, displayName: displayName.trim() });
        navigate('/', { replace: true });
      }
    } catch (err) {
      const banner = toErrorBanner(err);
      const emailTaken =
        (err instanceof HttpApiError && err.code.startsWith('EMAIL_')) ||
        /already registered|already exists/i.test(banner.message);
      if (emailTaken) {
        setFieldErrors({ email: banner.message });
      } else {
        setError(banner);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-bg text-fg lg:grid-cols-[1.05fr_1fr]">
      <AuthBrandPanel />

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm" noValidate>
          <div className="mb-6">
            <Badge tone="primary">New account</Badge>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight">Create your account</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Start creating short videos from your niche — no editing skills needed.
            </p>
          </div>

          {registered ? (
            <p role="status" className="text-sm text-muted">Check your email to verify your account, then sign in.</p>
          ) : <>
          <div className="space-y-3.5">
            <Field label="Display name" error={fieldErrors.displayName}>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" aria-invalid={Boolean(fieldErrors.displayName)} />
            </Field>
            <Field label="Email" error={fieldErrors.email}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} />
            </Field>
            <Field label="Password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`} error={fieldErrors.password}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" aria-invalid={Boolean(fieldErrors.password)} />
            </Field>
            <Field label="Confirm password" error={fieldErrors.confirmPassword}>
              <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" aria-invalid={Boolean(fieldErrors.confirmPassword)} />
            </Field>
          </div>

          {error ? <ErrorBanner error={error} className="mt-3" /> : null}

          <Button type="submit" variant="primary" className="mt-5 w-full justify-center" disabled={pending}>
            {pending ? 'Creating account…' : 'Create account'}
            <UserPlus className="h-4 w-4" />
          </Button>
          </>}

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary underline-offset-2 hover:underline">
              Sign in
            </Link>
          </p>
          <p className="mt-2 text-center text-[11px] text-muted">
            <Link to="/" className="underline-offset-2 hover:underline">Back to home</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
