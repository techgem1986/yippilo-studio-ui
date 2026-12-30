import { CalendarClock, KeyRound, Lock, Sparkles } from 'lucide-react';

/**
 * Marketing panel shown next to the signed-out forms (sign in and create account). Written for a
 * creator, not for whoever installed the app (COPY-001).
 */
export function AuthBrandPanel({ isHttp }: { isHttp: boolean }) {
  const tiles = [
    { icon: KeyRound, title: 'Bring your own AI key', body: 'Connect the AI service you already pay for, or use included credits.' },
    {
      icon: Lock,
      title: 'Your videos stay on this computer',
      body: isHttp ? 'The studio runs locally and signs you in with a secure session.' : 'Nothing leaves your machine unless you publish it.',
    },
    { icon: CalendarClock, title: 'Schedule to YouTube, Facebook and Instagram', body: 'Approve every post yourself, or let a series publish on its own.' },
    { icon: Sparkles, title: 'Make faceless Shorts and Reels', body: 'Scripts, AI visuals, voice-over and scheduling in one place.' },
  ];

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
        <p className="text-4xl font-semibold leading-tight tracking-tight">
          Make faceless Shorts and Reels
          <span className="bg-gradient-to-r from-primary to-violet bg-clip-text text-transparent"> on autopilot</span>.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Scripts, AI visuals, voice-over and scheduling to YouTube, Facebook and Instagram — all in one studio that runs on your computer.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {tiles.map((f) => (
            <div key={f.title} className="rounded-xl border border-line bg-panel/60 p-3.5 backdrop-blur">
              <f.icon className="mb-2 h-4 w-4 text-primary" />
              <div className="text-xs font-semibold">{f.title}</div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="text-[11px] text-muted">Everything you make is saved in your own studio.</div>
    </div>
  );
}
