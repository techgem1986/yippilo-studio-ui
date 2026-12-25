import { ArrowRight, KeyRound, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Field, Input } from '@/components/ui';
import { useApp } from '@/store/app-context';

export function LoginScreen() {
  const { login, db, apiMode, sessionNotice } = useApp();
  const isHttp = apiMode === 'http';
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

  return (
    <div className="grid min-h-screen bg-bg text-fg lg:grid-cols-[1.05fr_1fr]">
      {/* brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden p-10 lg:flex">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_15%,hsl(var(--violet)/0.28),transparent_45%),radial-gradient(circle_at_75%_80%,hsl(var(--primary)/0.22),transparent_50%),linear-gradient(160deg,hsl(var(--panel)),hsl(var(--bg)))]" />
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet text-white">
            <Sparkles className="h-4.5 w-4.5" />
          </span>
          <div>
            <div className="text-sm font-semibold leading-none">Yippilo Studio</div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted">AI faceless video automation</div>
          </div>
        </div>

        <div className="max-w-lg">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Your local studio for
            <span className="bg-gradient-to-r from-primary to-violet bg-clip-text text-transparent"> faceless video</span>.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Configure AI providers, generate scripts, build hybrid AI + FFmpeg videos and publish to YouTube, Facebook and
            Instagram — all from one locally installed application.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              { icon: KeyRound, title: 'BYOK or managed credits', body: 'Two ledgers, immutable transactions, reserve-then-reconcile.' },
              {
                icon: ShieldCheck,
                title: isHttp ? 'Backend session auth' : 'Demo-only secret handling',
                body: isHttp
                  ? 'HttpOnly session cookie with CSRF header; secrets never reach the browser.'
                  : 'The mock stores masked placeholders only; backend encryption is not integrated.',
              },
              { icon: Lock, title: 'Local-first by design', body: 'PostgreSQL, RabbitMQ, Redis and MinIO on your machine.' },
              { icon: Sparkles, title: 'Automation engine', body: 'Series → topics → scripts → videos → publishing on a schedule.' },
            ].map((f) => (
              <div key={f.title} className="rounded-xl border border-line bg-panel/60 p-3.5 backdrop-blur">
                <f.icon className="mb-2 h-4 w-4 text-primary" />
                <div className="text-xs font-semibold">{f.title}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="text-[11px] text-muted">Requirements finalized · Technical design v1.0 · Local-first deployment</div>
      </div>

      {/* form panel */}
      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-6">
            <Badge tone="success">Local admin account</Badge>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">Sign in to your workspace</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              First local installation ships with a single-user workspace — no external registration or email verification
              required (FR-AUTH-003).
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
            {isHttp
              ? 'Signs in to the local Spring Boot backend using a database-backed session cookie (POST /api/v1/auth/login).'
              : 'Demo sign-in is client-side only. Production authentication and secret storage require the backend.'}
          </p>
        </form>
      </div>
    </div>
  );
}
