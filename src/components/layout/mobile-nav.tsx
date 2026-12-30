import { Sparkles, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { apiMode } from '@/api/transport';
import { Button, useFocusTrap } from '@/components/ui';
import { cn } from '@/lib/utils';
import { NAV } from './nav';

/**
 * Slide-over navigation for viewports below `md`, where the sidebar is hidden (A11Y-001).
 * Reuses `NAV` so the labels can never drift from the desktop sidebar.
 */
export function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(open, ref);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex md:hidden">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fadeIn" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        id="mobile-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        tabIndex={-1}
        className="relative z-10 flex h-full w-[264px] max-w-[85vw] flex-col border-r border-line bg-panel shadow-pop animate-slideUp outline-none"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <span className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold leading-none">Yippilo Studio</span>
          </span>
          <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <nav aria-label="Main" className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {NAV.map((section) => (
            <div key={section.group}>
              <div className="label-caps px-3 pb-1.5">{section.group}</div>
              <div className="space-y-0.5">
                {section.items
                  .filter((item) => apiMode === 'http' || !item.httpOnly)
                  .map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition',
                          isActive ? 'bg-primary/15 text-primary' : 'text-muted hover:bg-panel2 hover:text-fg',
                        )
                      }
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </NavLink>
                  ))}
              </div>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
