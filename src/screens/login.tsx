import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HttpApiError, toErrorBanner } from '@/api/http-client';
import { AuthBrandPanel } from '@/components/auth/auth-brand-panel';
import { Badge, Button, ErrorBanner, Field, Input } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { useDocumentTitle } from '@/lib/document-title';
import { useApp } from '@/store/app-context';
import { firebaseResendVerification, firebaseResetPassword, firebaseSignInWithEmailPassword, firebaseSignInWithGoogle, firebaseSignOut, getFirebaseAuth } from '@/lib/firebase';

export function LoginScreen() {
  const { login, firebaseLogin, sessionNotice } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | BannerError | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const firebaseEnabled = getFirebaseAuth() !== null;
  useDocumentTitle('Sign in');

  /** FLOW-005: in-product recovery guidance (no self-service reset exists yet; no request is sent). */
  const showReset = params.get('forgot') === '1';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setUnverified(false);
    setPending(true);
    try {
      if (firebaseEnabled) {
        const token = await firebaseSignInWithEmailPassword(email, password);
        try {
          await firebaseLogin(token);
        } catch (err) {
          await firebaseSignOut();
          throw err;
        }
      } else {
        await login(email, password);
      }
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof HttpApiError && err.code === 'EMAIL_NOT_VERIFIED') setUnverified(true);
      setError(toErrorBanner(err));
    } finally {
      setPending(false);
    }
  }

  async function resendVerification() {
    setPending(true);
    setError(null);
    try {
      await firebaseResendVerification(email, password);
      setUnverified(false);
      setNotice('Verification email sent. Check your inbox before signing in.');
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setPending(false);
    }
  }

  async function googleLogin() {
    setError(null);
    setPending(true);
    try {
      const token = await firebaseSignInWithGoogle();
      try {
        await firebaseLogin(token);
      } catch (err) {
        await firebaseSignOut();
        throw err;
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setPending(false);
    }
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await firebaseResetPassword(email);
      setNotice('If an account exists for this address, a password reset email has been sent.');
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-bg text-fg lg:grid-cols-[1.05fr_1fr]">
      <AuthBrandPanel />

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-6">
            <Badge tone="primary">Welcome back</Badge>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight">Sign in to Yippilo Studio</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Sign in with your account to create videos, schedule series and publish to your social accounts.
            </p>
          </div>

          {sessionNotice ? (
            <div role="status" className="mt-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
              {sessionNotice}
            </div>
          ) : null}
          {notice && !showReset ? <p role="status" className="mt-3 text-xs text-muted">{notice}</p> : null}

          {showReset && firebaseEnabled ? (
            <form onSubmit={resetPassword}>
              <Field label="Email">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </Field>
              {notice ? <p role="status" className="mt-3 text-xs text-muted">{notice}</p> : null}
              {error ? <ErrorBanner error={error} className="mt-3" /> : null}
              {unverified ? (
                <Button type="button" variant="secondary" className="mt-3 w-full justify-center" disabled={pending} onClick={() => void resendVerification()}>
                  Resend verification email
                </Button>
              ) : null}
              <Button type="submit" variant="primary" className="mt-4 w-full justify-center" disabled={pending}>Send reset email</Button>
              <Button type="button" variant="secondary" className="mt-4 w-full justify-center" onClick={() => setParams({}, { replace: true })}>Back to sign in</Button>
            </form>
          ) : showReset ? (
            <>
              <div className="rounded-lg border border-line bg-panel2 px-3 py-3 text-xs leading-relaxed text-muted">
                Password reset is not available in this studio yet. Ask your studio administrator to
                reset your password.
              </div>
              <Button
                type="button"
                variant="secondary"
                className="mt-4 w-full justify-center"
                onClick={() => setParams({}, { replace: true })}
              >
                Back to sign in
              </Button>
            </>
          ) : (
            <form onSubmit={submit}>
              <div className="space-y-3.5">
                <Field label="Email">
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="you@example.com" required />
                </Field>
                <Field label="Password">
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
                </Field>
                <p className="text-right">
                  <Link
                    to="/login?forgot=1"
                    className="text-[11px] font-medium text-primary underline-offset-2 hover:underline"
                  >
                    Forgot your password?
                  </Link>
                </p>
              </div>

              {error ? <ErrorBanner error={error} className="mt-3" /> : null}

              <Button type="submit" variant="primary" className="mt-5 w-full justify-center" disabled={pending}>
                {pending ? 'Signing in…' : 'Sign in'}
                <ArrowRight className="h-4 w-4" />
              </Button>
              {firebaseEnabled ? (
                <Button type="button" variant="secondary" className="mt-3 w-full justify-center" disabled={pending} onClick={() => void googleLogin()}>
                  Continue with Google
                </Button>
              ) : null}
            </form>
          )}

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            New to Yippilo Studio?{' '}
            <Link to="/signup" className="font-semibold text-primary underline-offset-2 hover:underline">
              Create an account
            </Link>
          </p>
          <p className="mt-2 text-center text-[11px] text-muted">
            <Link to="/" className="underline-offset-2 hover:underline">Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
