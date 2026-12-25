import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';
import { CommandPalette } from './command-palette';
import { PALETTE_ENTRIES } from './nav';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

export function AppShell() {
  const { toasts, dismissToast } = useApp();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);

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

  return (
    <div className="flex h-full min-h-screen bg-bg text-fg">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenPalette={() => setPaletteOpen(true)} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1560px] px-5 py-5">
            <Outlet />
          </div>
        </main>
      </div>

      {paletteOpen ? (
        <CommandPalette
          entries={PALETTE_ENTRIES}
          onClose={() => setPaletteOpen(false)}
          onNavigate={(to) => {
            setPaletteOpen(false);
            navigate(to);
          }}
        />
      ) : null}

      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[340px] flex-col gap-2">
        {toasts.map((t) => (
          <button
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={cn(
              'pointer-events-auto rounded-xl border px-3.5 py-2.5 text-left text-xs shadow-pop animate-slideUp',
              t.level === 'ERROR'
                ? 'border-danger/40 bg-danger/15 text-danger'
                : t.level === 'SUCCESS'
                  ? 'border-success/40 bg-success/15 text-success'
                  : t.level === 'WARNING'
                    ? 'border-warning/40 bg-warning/15 text-warning'
                    : 'border-line bg-panel text-fg',
            )}
          >
            <div className="font-semibold">{t.level === 'ERROR' ? 'Action failed' : t.level === 'SUCCESS' ? 'Done' : 'Heads up'}</div>
            <div className="mt-0.5 leading-relaxed opacity-90">{t.message}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
