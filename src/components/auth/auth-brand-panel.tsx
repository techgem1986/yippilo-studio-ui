import { KeyRound, Lock, ShieldCheck, Sparkles } from 'lucide-react';

/**
 * Marketing panel shown next to the signed-out forms (sign in and create account). Both screens
 * describe the same product surface, so the panel lives in one place and only the security copy
 * depends on the active transport (FR-AUTH-003).
 */
export function AuthBrandPanel({ isHttp }: { isHttp: boolean }) {
  return (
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
  );
}
