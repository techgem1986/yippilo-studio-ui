import { LogOut, Sparkles } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import api from '@/api/client';
import { apiMode } from '@/api/transport';
import { Button, Select, StatusDot } from '@/components/ui';
import { cn } from '@/lib/utils';
import { useOptionalHttpWorkspace } from '@/screens/http-workspace-context';
import { useApp } from '@/store/app-context';
import { NAV } from './nav';

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('');
}
export function Sidebar() {
  const { db, logout, act } = useApp();
  const httpCtx = useOptionalHttpWorkspace();
  const http = apiMode === 'http' ? httpCtx : null;
  const displayName = http ? (http.user?.displayName ?? 'Backend session') : db.user.displayName;
  const email = http ? (http.user?.email ?? '') : db.user.email;

  return (
    <aside className="hidden w-[236px] shrink-0 flex-col border-r border-line bg-panel/70 md:flex">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet text-white">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-semibold leading-none">Yippilo Studio</div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.16em] text-muted">Local-first studio</div>
        </div>
      </div>

      <div className="px-3 pb-3">
        {http ? (
          <Select
            value={http.activeWorkspaceId ?? ''}
            onChange={(event) => http.selectWorkspace(event.target.value || null)}
            className="h-9 text-xs"
            aria-label="Workspace"
            disabled={http.workspaces.length === 0}
          >
            {http.workspaces.length === 0 ? <option value="">No workspaces</option> : null}
            {http.workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name} · {workspace.workspaceType}
              </option>
            ))}
          </Select>
        ) : (
          <Select
            value={db.activeWorkspaceId}
            onChange={(e) => act('workspace', () => api.workspace.setActive(e.target.value))}
            className="h-9 text-xs"
            aria-label="Workspace"
          >
            {db.workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} · {w.workspaceType}
              </option>
            ))}
          </Select>
        )}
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
        {http ? (
          <div className="mb-2 flex items-center justify-between rounded-lg border border-success/25 bg-success/10 px-2.5 py-2 text-[11px] text-success">
            <span className="flex items-center gap-1.5">
              <StatusDot tone="success" /> Backend session
            </span>
            <span className="font-mono text-[10px] opacity-80">
              {http.systemInfo?.runtimeRole?.toLowerCase() ?? 'api'}
            </span>
          </div>
        ) : (
          <div className="mb-2 flex items-center justify-between rounded-lg border border-success/25 bg-success/10 px-2.5 py-2 text-[11px] text-success">
            <span className="flex items-center gap-1.5">
              <StatusDot tone="neutral" /> Mock secrets masked
            </span>
            <span className="font-mono text-[10px] opacity-80">{db.settings.encryptionKeyVersion}</span>
          </div>
        )}
        <div className="flex items-center gap-2.5 px-1 py-1.5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet to-primary text-[11px] font-semibold text-white">
            {initials(displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold">{displayName}</div>
            <div className="truncate text-[10px] text-muted">{email}</div>
          </div>
          <Button variant="ghost" size="icon" title="Sign out" aria-label="Sign out" onClick={logout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
