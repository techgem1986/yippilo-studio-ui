import { Menu, Moon, Search, Sun } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui';
import { useDocumentTitle } from '@/lib/document-title';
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
  paletteTriggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useApp();
  const title = TITLES[pathname] ?? (pathname.startsWith('/admin/') ? 'Admin' : null);
  // The page renders its own <h1> (A11Y-003); the browser tab gets the per-route title (A11Y-007).
  useDocumentTitle(title);

  return (
    <header className="flex items-center justify-between gap-3 border-b border-line bg-panel/60 px-4 py-2.5">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={onOpenNav}
          aria-label="Open navigation"
          aria-expanded={navOpen}
        >
          <Menu className="h-4 w-4" />
        </Button>
        <div className="text-sm font-semibold tracking-tight">{title ?? 'Yippilo Studio'}</div>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          ref={paletteTriggerRef}
          variant="ghost"
          size="sm"
          onClick={onOpenPalette}
          aria-label="Search pages (⌘K)"
          className="gap-1.5 text-xs text-muted"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Jump to…</span>
          <kbd className="hidden rounded border border-line px-1 py-0.5 text-[10px] sm:inline">⌘K</kbd>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
