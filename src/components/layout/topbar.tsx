import { Bell, CheckCheck, Menu, Moon, Search, Sun } from 'lucide-react';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '@/api/client';
import { apiMode } from '@/api/transport';
import { Badge, Button } from '@/components/ui';
import { NOTIFICATION_LEVEL_LABELS } from '@/data/labels';
import { cn } from '@/lib/utils';
import { useOptionalHttpWorkspace } from '@/screens/http-workspace-context';
import { useApp } from '@/store/app-context';
import { TITLES } from './nav';

export function Topbar({
  onOpenPalette,
  onOpenNav,
  navOpen,
  paletteTriggerRef,
}: {
  onOpenPalette: () => void;
  onOpenNav: () => void;
  navOpen: boolean;
  paletteTriggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { db, theme, toggleTheme, act } = useApp();
  const httpCtx = useOptionalHttpWorkspace();
  const http = apiMode === 'http' ? httpCtx : null;
  const location = useLocation();
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);

  const unread = http ? 0 : db.notifications.filter((n) => !n.read).length;
  const workspace = db.workspaces.find((w) => w.id === db.activeWorkspaceId) ?? db.workspaces[0];
  const httpWorkspace = http
    ? (http.workspace ?? http.workspaces.find((item) => item.id === http.activeWorkspaceId) ?? null)
    : null;
  const subtitle = http
    ? `${httpWorkspace?.name ?? 'No workspace selected'} · ${httpWorkspace?.timezone ?? '—'} · connected to your local backend`
    : `${workspace?.name ?? 'No workspace'} · ${workspace?.timezone ?? '—'} · demo mode`;
  const title = TITLES[location.pathname] ?? 'Yippilo Studio';
  const bellLabel = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';

  /* Escape closes the notifications popover and hands focus back to the bell (A11Y-012). */
  useEffect(() => {
    if (!bellOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBellOpen(false);
        bellRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [bellOpen]);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-panel/60 px-4 backdrop-blur sm:gap-3 sm:px-5">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-label="Open navigation"
        aria-expanded={navOpen}
        aria-controls="mobile-navigation"
        onClick={onOpenNav}
      >
        <Menu className="h-4 w-4" />
      </Button>

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{title}</div>
        <div className="truncate text-[11px] text-muted">{subtitle}</div>
      </div>

      <button
        ref={paletteTriggerRef}
        onClick={onOpenPalette}
        className="hidden items-center gap-2 rounded-lg border border-line bg-panel2 px-3 py-1.5 text-xs text-muted transition hover:text-fg lg:flex"
      >
        <Search className="h-3.5 w-3.5" /> Search everything
        <kbd className="ml-6 rounded border border-line bg-panel px-1.5 py-0.5 text-[10px]">⌘K</kbd>
      </button>

      <div className="relative">
        <Button
          ref={bellRef}
          variant="ghost"
          size="icon"
          title="Notifications"
          aria-label={bellLabel}
          aria-expanded={bellOpen}
          aria-controls="notifications-panel"
          onClick={() => setBellOpen((v) => !v)}
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unread > 0 ? (
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-danger text-[9px] font-bold text-white"
            >
              {unread}
            </span>
          ) : null}
        </Button>
        {bellOpen ? (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setBellOpen(false)} aria-hidden="true" />
            <div
              id="notifications-panel"
              role="dialog"
              aria-label="Notifications"
              className="fixed left-4 right-4 top-[60px] z-40 rounded-xl border border-line bg-panel p-2 shadow-pop sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]"
            >
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-xs font-semibold">Notifications</span>
                {http ? null : (
                  <button
                    className="flex min-h-6 items-center gap-1 text-[11px] text-muted hover:text-fg"
                    onClick={() => act('notifications', () => api.notifications.markAllRead())}
                  >
                    <CheckCheck className="h-3 w-3" /> Mark all read
                  </button>
                )}
              </div>
              {http || db.notifications.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-muted">
                  No notifications yet. Approvals and publish results will appear here.
                </div>
              ) : (
                <div className="max-h-[320px] space-y-1 overflow-y-auto">
                  {db.notifications.map((n) => (
                    <div key={n.id} className={cn('rounded-lg border px-2.5 py-2', n.read ? 'border-transparent' : 'border-line bg-panel2')}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{n.title}</span>
                        <Badge tone={n.level === 'ERROR' ? 'danger' : n.level === 'WARNING' ? 'warning' : n.level === 'SUCCESS' ? 'success' : 'primary'}>
                          {NOTIFICATION_LEVEL_LABELS[n.level]}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>

      <Button
        variant="ghost"
        size="icon"
        title="Toggle theme"
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        onClick={toggleTheme}
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </Button>
    </header>
  );
}
