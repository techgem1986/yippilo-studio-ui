import { X } from 'lucide-react';
import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { Button, useEscape, useFocusTrap } from '@/components/ui';
import { cn } from '@/lib/utils';
import { useSession } from '@/screens/session-context';
import { visibleNav } from './nav';

/** Mobile slide-over navigation reusing the persona nav so labels can never drift. */
export function MobileNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isAdmin } = useSession();
  const ref = useRef<HTMLElement>(null);
  // Same dialog contract as Modal/Drawer (A11Y-002): Escape closes, focus moves in and stays in,
  // and closing returns focus to the button that opened the drawer.
  useEscape(onClose, open);
  useFocusTrap(open, ref);
  if (!open) return null;
  const sections = visibleNav(isAdmin);

  return (
    <div className="fixed inset-0 z-[65] md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <nav
        ref={ref}
        tabIndex={-1}
        className="absolute inset-y-0 left-0 flex w-[260px] flex-col gap-4 overflow-y-auto border-r border-line bg-panel p-4 outline-none"
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Menu</span>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close navigation">
            <X className="h-4 w-4" />
          </Button>
        </div>
        {sections.map((section) => (
          <div key={section.group}>
            <div className="label-caps pb-1.5">{section.group}</div>
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition',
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
  );
}
