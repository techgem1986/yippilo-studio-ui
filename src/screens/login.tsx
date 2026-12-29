import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { AuthBrandPanel } from '@/components/auth/auth-brand-panel';
import { Badge, Button, Field, Input } from '@/components/ui';
import { useApp } from '@/store/app-context';
import { SignupScreen } from './signup';

export function LoginScreen() {
  const { login, db, apiMode, sessionNotice } = useApp();
  const isHttp = apiMode === 'http';
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState(isHttp ? '' : db.user.email);
  const [password, setPassword] = useState(isHttp ? '' : 'yippilo');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setPending(false);
    }
  }

  if (mode === 'signup') {
    return <SignupScreen onSwitchToSignIn={() => setMode('signin')} />;
  }

  return (
    <div className="grid min-h-screen bg-bg text-fg lg:grid-cols-[1.05fr_1fr]">
      <AuthBrandPanel isHttp={isHttp} />

      {/* form panel */}
      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-6">
            <Badge tone="success">Local admin account</Badge>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">Sign in to your workspace</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              First local installation ships with a single-user workspace — no external registration or email verification
              required (FR-AUTH-003). Additional accounts can be created when the backend enables registration.
            </p>
          </div>

          {sessionNotice ? (
            <div role="status" className="mt-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
              {sessionNotice}
            </div>
          ) : null}

          <div className="space-y-3.5">
            <Field label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="admin@yippilo.local" />
            </Field>
            <Field label="Password" hint={isHttp ? 'Local administrator password from .env' : 'Demo password: yippilo'}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </Field>
          </div>

          {error ? (
            <div role="alert" className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</div>
          ) : null}

          <Button type="submit" variant="primary" className="mt-5 w-full justify-center" disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in'}
            <ArrowRight className="h-4 w-4" />
          </Button>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            Need a new account?{' '}
            <button
              type="button"
              onClick={() => setMode('signup')}
              className="font-semibold text-primary underline-offset-2 hover:underline"
            >
              Create an account
            </button>
          </p>

          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
            {isHttp
              ? 'Signs in to the local Spring Boot backend using a database-backed session cookie (POST /api/v1/auth/login).'
              : 'Demo sign-in is client-side only. Production authentication and secret storage require the backend.'}
          </p>
        </form>
      </div>
    </div>
  );
}
