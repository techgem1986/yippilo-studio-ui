import { LogOut, ShieldCheck, Sparkles } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { Button } from '@/components/ui';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useSession } from '@/screens/session-context';
import { useApp } from '@/store/app-context';
import { visibleNav } from './nav';

export function Sidebar() {
  const { logout } = useApp();
  const { user, isAdmin } = useSession();
  const sections = visibleNav(isAdmin);

  return (
    <aside className="hidden w-[236px] shrink-0 flex-col border-r border-line bg-panel/70 md:flex">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet text-white">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-semibold leading-none">Yippilo Studio</div>
          <div className="mt-1 text-[10px] text-muted">AI video studio</div>
        </div>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <div key={section.group}>
            <div className="label-caps px-3 pb-1.5">{section.group}</div>
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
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

      <div className="border-t border-line p-3">
        {isAdmin ? (
          <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-violet/25 bg-violet/10 px-2.5 py-2 text-[11px] text-violet-text">
            <ShieldCheck className="h-3.5 w-3.5" /> Platform administrator
          </div>
        ) : null}
        <div className="flex items-center gap-2.5 px-1 py-1.5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet to-primary text-[11px] font-semibold text-white">
            {initials(user?.displayName ?? 'Studio')}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold" title={user?.displayName ?? undefined}>
              {user?.displayName ?? 'Account'}
            </div>
            <div className="truncate text-[10px] text-muted" title={user?.email ?? undefined}>
              {user?.email ?? ''}
            </div>
          </div>
          <Button variant="ghost" size="icon" title="Sign out" aria-label="Sign out" onClick={logout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
