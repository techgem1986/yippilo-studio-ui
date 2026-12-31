import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useSession } from '@/screens/session-context';
import { useApp } from '@/store/app-context';
import { CommandPalette } from './command-palette';
import { MobileNav } from './mobile-nav';
import { paletteEntries } from './nav';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

const TOAST_HEADING = { ERROR: 'Action failed', SUCCESS: 'Done', WARNING: 'Heads up', INFO: 'Heads up' } as const;

export function AppShell() {
  const { toasts, dismissToast } = useApp();
  const { isAdmin } = useSession();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const paletteTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const toastTone = (level: string) =>
    level === 'ERROR'
      ? 'border-danger/40 bg-danger/15 text-danger'
      : level === 'SUCCESS'
        ? 'border-success/40 bg-success/15 text-success'
        : level === 'WARNING'
          ? 'border-warning/40 bg-warning/15 text-warning'
          : 'border-line bg-panel text-fg';

  const renderToast = (t: (typeof toasts)[number]) => (
    <div
      key={t.id}
      role={t.level === 'ERROR' ? 'alert' : undefined}
      className={cn('pointer-events-auto flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs shadow-pop animate-slideUp', toastTone(t.level))}
    >
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{TOAST_HEADING[t.level]}</div>
        <div className="mt-0.5 leading-relaxed opacity-90">{t.message}</div>
      </div>
      <button
        type="button"
        onClick={() => dismissToast(t.id)}
        aria-label={`Dismiss notification: ${t.message}`}
        className="grid h-6 w-6 shrink-0 place-items-center rounded-md opacity-70 transition hover:opacity-100 focus:outline-none focus-ring"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  return (
    <div className="flex h-full min-h-screen bg-bg text-fg">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenPalette={() => setPaletteOpen(true)} onOpenNav={() => setNavOpen(true)} navOpen={navOpen} paletteTriggerRef={paletteTriggerRef} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1560px] px-5 py-5">
            <Outlet />
          </div>
        </main>
      </div>

      <MobileNav open={navOpen} onClose={() => setNavOpen(false)} />

      {paletteOpen ? (
        <CommandPalette
          entries={paletteEntries(isAdmin)}
          onClose={() => setPaletteOpen(false)}
          returnFocusTo={paletteTriggerRef}
          onNavigate={(to) => {
            setPaletteOpen(false);
            navigate(to);
          }}
        />
      ) : null}

      {/* Live regions exist on every screen so async outcomes and failures are announced (A11Y-005). */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[min(340px,calc(100vw-2.5rem))] flex-col gap-2">
        <div role="status" aria-live="polite" className="flex flex-col gap-2">
          {toasts.filter((t) => t.level !== 'ERROR').map(renderToast)}
        </div>
        <div aria-live="assertive" className="flex flex-col gap-2">
          {toasts.filter((t) => t.level === 'ERROR').map(renderToast)}
        </div>
      </div>
    </div>
  );
}
